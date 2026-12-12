type Props = {
  name: string;
  initials: string;
  avatar?: string | null;
  size?: 'sm' | 'lg' | 'xl';
};

export function Avatar({ initials, avatar, size = 'sm' }: Props) {
  const px = size === 'xl' ? 104 : size === 'lg' ? 40 : 28;
  const sizeClass = size === 'lg' ? 'byline__avatar--lg' : size === 'xl' ? 'byline__avatar--xl' : '';
  return (
    <span className={`byline__avatar ${sizeClass}`}>
      {avatar ? (
        // Avatares de OAuth (Google, GitHub, LinkedIn) y URLs de perfil. Decorativo
        // (alt vacío): el nombre de la persona va siempre al lado, como texto o enlace.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatar} alt="" width={px} height={px} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
      ) : (
        initials
      )}
    </span>
  );
}
