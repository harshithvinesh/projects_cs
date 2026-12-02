function initials(user) {
  const source = user?.name || user?.username || user?.email || '?';
  return source
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

export default function Avatar({ user, size = 44, className = '' }) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.38) };
  if (user?.avatar) {
    return <img src={user.avatar} alt="" className={`avatar ${className}`} style={style} />;
  }
  return (
    <span className={`avatar avatar--initials ${className}`} style={style} aria-hidden="true">
      {initials(user)}
    </span>
  );
}
