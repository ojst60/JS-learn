// Shared header: marks the current page for assistive tech and for NavLink-style assertions.
const links = [["/", "Home"], ["/todos.html", "Todos"], ["/login.html", "Login"], ["/account.html", "Account"], ["/about.html", "About"]];
const nav = document.querySelector("nav");
nav.setAttribute("aria-label", "Main");
for (const [href, label] of links) {
  const a = document.createElement("a");
  a.href = href;
  a.textContent = label;
  if (location.pathname === href) a.setAttribute("aria-current", "page");
  nav.append(a);
}
