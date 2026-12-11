import { Inject, Injectable, OnApplicationShutdown, OnModuleInit, Logger } from "@nestjs/common";
import { Job, Worker } from "bullmq";
import { ENV, Env } from "../config/env";
import { GITHUB_CLIENT_FACTORY, GithubClientFactory } from "../github/github.module";
import { REVIEW_QUEUE_NAME } from "../queue/queue.module";
import { ReviewJobData } from "../webhook/review-job";
import { Octokit } from "@octokit/rest";
import { filterReviewableFiles } from "./review.diff-filter";


export type ReviewResult =   | { kind: 'skipped'; reason: string }| { kind: 'done'; files: number; additions: number; deletions: number; kept: number; skipped: number};

@Injectable()
export class ReviewWorker implements OnModuleInit, OnApplicationShutdown {
    private readonly logger = new Logger(ReviewWorker.name);
    private worker?: Worker<ReviewJobData>;

    constructor(
        @Inject(ENV) private readonly env: Env,
        @Inject(GITHUB_CLIENT_FACTORY) private readonly githubFactory: GithubClientFactory
    ) {}

    onModuleInit(): void {
        this.worker = new Worker<ReviewJobData>(
            REVIEW_QUEUE_NAME, 
            // function responsible for handling job
            async (job: Job<ReviewJobData>) => {
                return this.processedJob(job);
            },
            {
                connection: {
                    host: this.env.REDIS_HOST,
                    port: this.env.REDIS_PORT,
                    maxRetriesPerRequest: null
                },
            } 
        );

        this.worker.on('failed', (job, err) =>{
            this.logger.error( `Job ${job?.id} failed ${err.message}`);
        });

        this.worker.on('error', error => {
            this.logger.error(`Worker error ${error.message}`);
        });

        this.worker.on('completed', (job) => {
            this.logger.log(`Job ${job?.id}`);
        });
    };

    private async processedJob(job: Job<ReviewJobData>): Promise<ReviewResult> {
        const { installationId, owner, repo, prNumber, headSha } = job.data;

        // Octokit object created to get access to GihubApi
        const octokit: Octokit = this.githubFactory.forInstallation(installationId);
        
        // app Jwt
        const appAuth = (await octokit.auth({ type: 'app'})) as { token : string};
        this.logger.debug(`App JWT tự tạo: ${(appAuth.token).slice(0,10)}`);

        // 2. Xem chuỗi Installation Access Token (do GitHub cấp lại từ JWT trên)
        const installationAuth = (await octokit.auth({ type: 'installation', installationId,})) as { token: string; expiresAt: string };
        this.logger.debug(`Installation Token: ${(installationAuth.token).slice(0,10)} (Hết hạn lúc: ${installationAuth.expiresAt})`);
        /* 
            check whether pr need to continuely review since it may took a lot of time in queue.
            At that time, there are two consequences
                1) User merge or close PR: review is unworthy in this case
                2) User push other commits: so this commit is behind from the latest one, wasting LLM resource 
        */
        // So ask Github current status of this commit before heading over
        // This is equivalent to HTTP GET /repos/{owner}/{repo}/pulls/{pull_number}.
        // data: pr mean get data and named it pr 


        /*
            
            {
            "number": 5,
            "state": "open",                 ← "open" or "closed"
            "merged": false,
            "title": "Fix login bug",
            "head": { "sha": "a1b2c3...", "ref": "fix-login" },   ← latest commit PR
            "base": { "ref": "main" }
            }        
        */
        const { data: pr } = await octokit.rest.pulls.get({owner, repo, pull_number: prNumber});
        if (pr.state !== 'open') {
            this.logger.log(`User has merged or closed PR`);
            return { kind: 'skipped', reason : 'pr closed'};
        }

        // check latest commit
        if (pr.head.sha !== headSha) {
            this.logger.log(`User push other commit`);
            return  { kind: 'skipped' , reason : 'stale commit'};
        }

        // Get diff. This will be transferred to LLM
        const files = await octokit.paginate(octokit.rest.pulls.listFiles, {
            owner, repo, pull_number: prNumber, per_page: 100
        });

        /*
        [
            {
                "filename": "src/auth/login.ts",
                "status": "modified",          ← added | modified | removed | renamed
                "additions": 12,               
                "deletions": 3,                
                "patch": "@@ -10,7 +10,16 @@ export function login() {\n-  const x = 1;\n+  const x = 2;\n ..."
            },
            {
                "filename": "logo.png",
                "status": "added",
                "additions": 0,
                "deletions": 0
                                            ← NO "patch" (file binary)
            }
            ]
        */

        // calculate list of reviewable file 
        const { kept, skipped } = filterReviewableFiles(files);

        for (const skip of skipped) {
            this.logger.log(`Name: ${skip.filename} and reason: ${skip.reason}`);
        }
        // number of additions and deletions
        const totalAdditions = kept.reduce((sum, f) => sum + f.additions, 0);
        const totalDeletions = kept.reduce((sum, f) => sum + f.deletions, 0);

        return { kind: 'done', files: files.length, additions: totalAdditions, deletions: totalDeletions, kept: kept.length, skipped: skipped.length};
    };

    async onApplicationShutdown(signal?: string): Promise<void> {
        await this.worker?.close();
    };
}
