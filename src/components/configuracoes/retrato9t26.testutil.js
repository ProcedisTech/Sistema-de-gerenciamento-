// Árvore do DOM sem depender da ordem dos atributos nem dos ids gerados pelo React.
export function retrato(raiz) {
  const ids = [];
  const trocar = (v) =>
    v.replace(/(:r[0-9a-z]+:|«r[0-9a-z]+»|_r_[0-9a-z]+_)/g, (id) => {
      if (!ids.includes(id)) ids.push(id);
      return `ID${ids.indexOf(id)}`;
    });
  const ver = (no) => {
    if (no.nodeType === 3) return no.textContent;
    const atributos = [...no.attributes]
      .map((a) => [a.name, a.value])
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([n, v]) => [n, trocar(v)]);
    return [
      no.tagName,
      atributos,
      no.tagName === "INPUT" ? [no.checked, no.disabled, no.value] : 0,
      [...no.childNodes].map(ver),
    ];
  };
  return ver(raiz);
}
