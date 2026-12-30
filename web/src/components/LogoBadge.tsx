import '../styles/cosmetics.css';
import { CrestLogo } from './CrestLogo';

// Le logo de l'appli : l'écusson au cavalier dans un médaillon rond, aux couleurs du thème
// (le même rendu que l'avatar « logo »). La taille se règle en CSS avec la classe passée.
export function LogoBadge({ className = '' }: { className?: string }) {
  return (
    <span className={`logo-badge ${className}`} role="img" aria-label="SHMD Chess">
      <span className="logo-badge-in"><CrestLogo size={64} /></span>
    </span>
  );
}
