import { Module } from '@nestjs/common';
import { ENV, Env, loadPrivateKey } from '../config/env';
import { Octokit } from '@octokit/rest';
import { createAppAuth } from '@octokit/auth-app';

export const GITHUB_CLIENT_FACTORY = Symbol('GITHUB_CLIENT_FACTORY')

export interface GithubClientFactory {
    forInstallation(installationId: number): Octokit;
}

@Module({
    providers: [{
        provide: GITHUB_CLIENT_FACTORY,
        inject: [ENV],
        // run once when app start
        useFactory: (env : Env): GithubClientFactory => {
            const privateKey = loadPrivateKey(env.GITHUB_PRIVATE_KEY_PATH);
            return {
                // run whenever worker call installationid passed by worker
                forInstallation: (installationId: number) => 
                    // 
                    new Octokit({
                        authStrategy: createAppAuth,
                        auth: {
                            appId: env.GITHUB_APP_ID,
                            privateKey: privateKey,
                            installationId: installationId
                        }
                    })
            };
        } 
    }],
    exports: [GITHUB_CLIENT_FACTORY],
})

export class GithubModule {}
