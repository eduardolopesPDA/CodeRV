// Roda antes de cada arquivo de teste, antes dos imports do app.
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.JWT_SECRET ??= "segredo-so-para-testes";
// Nenhum teste fala com a Anthropic: sem chave, qualquer chamada esquecida falha em vez de gastar.
process.env.ANTHROPIC_API_KEY = "";
// Fixa a origem do CORS para os testes não dependerem do .env de quem roda.
process.env.WEB_ORIGIN = "http://localhost:5173";
// Os testes cadastram muitos usuários do mesmo IP; o limite de cadastro é testado à parte.
process.env.AUTH_REGISTER_HOURLY_LIMIT ??= "1000";
