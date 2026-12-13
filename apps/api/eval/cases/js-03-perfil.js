function renderizarSaudacao(container, usuario) {
  const titulo = document.createElement("h2");
  titulo.textContent = `Olá, ${usuario.nome}!`;
  container.appendChild(titulo);
}

function renderizarBio(container, usuario) {
  const bio = document.createElement("div");
  bio.className = "bio";
  bio.innerHTML = "<p>" + usuario.bio + "</p>";
  container.appendChild(bio);
}

function renderizarPerfil(container, usuario) {
  container.replaceChildren();
  renderizarSaudacao(container, usuario);
  renderizarBio(container, usuario);
}

export { renderizarPerfil };
