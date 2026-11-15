declare module 'cloudflare:workers' {
  // Une Cloudflare.Env al entorno de prueba.
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type -- merge tipado de tests
  interface ProvidedEnv extends Cloudflare.Env {}
}
