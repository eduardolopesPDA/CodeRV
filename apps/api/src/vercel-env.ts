// Na Vercel a API roda sempre como produção, mesmo que NODE_ENV não venha definido: o cookie
// seguro, o WEB_ORIGIN obrigatório e o cadastro fechado dependem dele. Importado antes do app.
process.env.NODE_ENV = "production";
