const traco = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
const icone = (conteudo) => function Icone({ tamanho = 24 }) {
  return <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" aria-hidden="true" {...traco}>{conteudo}</svg>;
};
export const IconeCardapio = icone(<><path d="M5 9h14l-1.6 11a1 1 0 0 1-1 1H7.6a1 1 0 0 1-1-1z" /><path d="M6 9c0-3.5 2.6-6 6-6s6 2.5 6 6" /></>);
export const IconeSacola = icone(<><path d="M5 8h14l1 13H4z" /><path d="M9 11V6a3 3 0 0 1 6 0v5" /></>);
export const IconePedidos = icone(<><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></>);
export const IconeConta = icone(<><circle cx="12" cy="8" r="4" /><path d="M4 21c1-5 4-7 8-7s7 2 8 7" /></>);
export const IconeVoltar = icone(<path d="M15 5l-7 7 7 7" />);
export const IconeCheck = icone(<path d="M5 13l4 4 10-11" />);
export const IconeCima = icone(<path d="M6 15l6-6 6 6" />);
export const IconeBaixo = icone(<path d="M6 9l6 6 6-6" />);
export const IconeLixo = icone(<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14" />);
export const IconeWhats = ({ tamanho = 22 }) => (
  <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3a.5.5 0 0 0 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.2c0-.2-.2-.2-.5-.4z" />
  </svg>
);
