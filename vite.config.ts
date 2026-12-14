import { defineConfig, loadEnv } from 'vite'

// Keep the engine cached when the habitat and its shaders change.
export default defineConfig({
  server:{
    fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/tmp/**']},
    watch:{ignored:['**/tmp/**']},
  },
  plugins:[{
    name:'habitat-development-api',
    apply:'serve',
    async configureServer(server){
      const { PGlite }=await import('@electric-sql/pglite')
      const { initialize }=await import('./server/database.mjs')
      const { createApp }=await import('./server/app.mjs')
      const { clerkAuth }=await import('./server/auth.mjs')
      const env=loadEnv(server.config.mode,server.config.root,['NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY'])
      const db=new PGlite('tmp/development.pglite')
      await initialize(db)
      server.httpServer?.once('close',()=>void db.close())
      const api=createApp(db,false,clerkAuth(env))
      server.middlewares.use((req,res,next)=>{
        if(req.url?.startsWith('/api/'))api(req,res,next)
        else next()
      })
    },
  }],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            { name: 'three-core', test: /three\.core\.js$/ },
            { name: 'three-renderer', test: /three\.module\.js$/ },
          ],
        },
      },
    },
  },
})
