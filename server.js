// Entrada usada pelo Vercel. O import explícito de express é necessário para
// que o builder @vercel/express reconheça este arquivo como entrypoint.
import express from 'express'
import app from './server/index.js'

void express

export default app
