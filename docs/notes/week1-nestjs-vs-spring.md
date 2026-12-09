# Week 1 note: NestJS vs Spring Boot (fill in as you learn)

| Spring Boot | NestJS | Note |
|---|---|---|
| @RestController | @Controller | |
| @Service / @Component | @Injectable provider | |
| @Configuration + @Bean | provider with useFactory | see queue.module.ts |
| @Autowired / constructor injection | constructor injection, @Inject(TOKEN) for non-class tokens | |
| application.yml + @Validated | env + zod (config/env.ts) | |
| @ControllerAdvice | Exception filters | |
