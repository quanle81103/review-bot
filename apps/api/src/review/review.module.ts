import { Module } from "@nestjs/common";
import { GithubModule } from "../github/github.module";
import { ReviewWorker } from "./review.processor";

@Module({
    imports: [GithubModule],
    providers: [ReviewWorker]
})

export class ReviewModule {}