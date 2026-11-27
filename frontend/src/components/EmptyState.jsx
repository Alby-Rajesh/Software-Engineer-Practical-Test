// Centred placeholder with an icon, title, text and optional action button.
export default function EmptyState({ Icon, title, text, children, small }) {
  return (
    <div className={`empty${small ? ' small' : ''}`}>
      {Icon && <span className="empty-icon" aria-hidden="true"><Icon size={22} /></span>}
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}
