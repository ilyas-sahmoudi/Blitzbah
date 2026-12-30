import { useState } from 'react';
import './Legal.css';

// Version des textes : la changer oblige chacun à accepter de nouveau.
export const TERMS_VERSION = '2026-12-22';
const KEY = 'shmd.terms';
const CONTACT = 'ilyassahmoudi.eng@gmail.com';

export function termsAccepted() {
  try { return localStorage.getItem(KEY) === TERMS_VERSION; } catch { return false; }
}
function acceptTerms() {
  try { localStorage.setItem(KEY, TERMS_VERSION); } catch { /* rien */ }
}

export function Terms() {
  return (
    <article className="legal-text">
      <h2>Conditions générales d&apos;utilisation</h2>
      <p className="muted">Version du {TERMS_VERSION.split('-').reverse().join('/')}</p>
      <h3>1. Éditeur</h3>
      <p>SHMD Chess est un jeu d&apos;échecs en ligne édité par Ilyas Sahmoudi, Fès (Maroc). Contact : {CONTACT}.</p>
      <h3>2. Acceptation</h3>
      <p>Utiliser SHMD Chess, avec ou sans compte, implique d&apos;accepter les présentes conditions et la politique de confidentialité. Si tu ne les acceptes pas, tu ne dois pas utiliser l&apos;application.</p>
      <h3>3. Âge</h3>
      <p>L&apos;application est réservée aux personnes de 13 ans et plus. Un mineur doit avoir l&apos;accord de ses parents ou de son tuteur légal.</p>
      <h3>4. Compte</h3>
      <p>Tu es responsable de ton compte et de ton mot de passe. Un seul compte par personne. Le pseudo ne doit pas être insultant, trompeur ni imiter une autre personne.</p>
      <h3>5. Fair-play et comportement</h3>
      <p>Sont interdits : l&apos;aide d&apos;un moteur ou d&apos;une autre personne pendant une partie en ligne, l&apos;exploitation de bugs, les comptes multiples, les robots, toute tentative de modifier le jeu ou le serveur, ainsi que les insultes, le harcèlement, les menaces et les contenus illégaux dans le chat. En cas d&apos;abus, le compte peut être suspendu ou supprimé, avec ses objets et sa progression.</p>
      <h3>6. Jetons, gemmes et objets virtuels</h3>
      <p>Les jetons, gemmes, objets de la boutique, niveaux et classements sont virtuels. Ils n&apos;ont aucune valeur monétaire, ne peuvent être ni échangés contre de l&apos;argent, ni vendus, ni transférés à un autre joueur. L&apos;éditeur peut ajuster l&apos;économie du jeu (prix, récompenses), ou corriger un solde obtenu par erreur ou par abus.</p>
      <h3>7. Achats avec de l&apos;argent réel</h3>
      <p>Les achats avec de l&apos;argent réel ne sont pas encore ouverts. S&apos;ils le deviennent, ils passeront par un prestataire de paiement et feront l&apos;objet de conditions de vente spécifiques, présentées avant tout paiement.</p>
      <h3>8. Disponibilité</h3>
      <p>L&apos;application est fournie « en l&apos;état ». L&apos;éditeur fait de son mieux pour qu&apos;elle fonctionne, mais ne garantit pas un service sans interruption ni erreur, et peut modifier ou arrêter des fonctionnalités.</p>
      <h3>9. Responsabilité</h3>
      <p>Dans les limites permises par la loi, l&apos;éditeur n&apos;est pas responsable des dommages indirects liés à l&apos;utilisation de l&apos;application, ni des messages envoyés par les joueurs.</p>
      <h3>10. Modifications</h3>
      <p>Ces conditions peuvent évoluer. La nouvelle version sera affichée dans l&apos;application et devra être acceptée pour continuer à jouer.</p>
      <h3>11. Droit applicable</h3>
      <p>Ces conditions sont soumises au droit marocain. En cas de litige, une solution amiable sera recherchée en priorité.</p>
    </article>
  );
}

export function Privacy() {
  return (
    <article className="legal-text">
      <h2>Politique de confidentialité</h2>
      <p className="muted">Version du {TERMS_VERSION.split('-').reverse().join('/')}</p>
      <h3>Données collectées</h3>
      <ul>
        <li><b>Compte :</b> adresse email, pseudo, mot de passe (enregistré uniquement sous forme chiffrée, jamais en clair), ou identifiant Google si tu te connectes avec Google.</li>
        <li><b>Profil (facultatif) :</b> prénom, sexe, date de naissance, pays, ville, téléphone/WhatsApp et bio, si tu choisis de les remplir dans « Mon profil ». Ils ne sont jamais affichés aux autres joueurs.</li>
        <li><b>Jeu :</b> jetons, gemmes, objets, missions, puzzles résolus, parties en ligne et contre l&apos;IA (coups, résultat, Elo), liste d&apos;amis.</li>
        <li><b>Chat :</b> les messages d&apos;une partie en ligne sont gardés le temps de la partie, pour l&apos;affichage.</li>
        <li><b>Coach IA :</b> quand tu poses une question au coach, ta question et les coups de la partie (avec l&apos;analyse du moteur) sont envoyés au modèle d&apos;IA de Cloudflare (Workers AI) pour écrire la réponse. Nous ne gardons que le nombre de questions par jour.</li>
        <li><b>Chat et clans :</b> les messages que tu écris à tes amis ou dans ton clan, ton clan et tes points de clan, et les joueurs que tu bloques. Les messages sont filtrés (gros mots, liens et numéros masqués) et effacés après 90 jours. Un message signalé, et le texte d&apos;une partie signalée, peuvent être lus par l&apos;éditeur du jeu pour décider d&apos;une sanction (message masqué, chat coupé).</li>
        <li><b>Connexions :</b> la date de ta dernière activité et l&apos;historique de tes connexions (date et méthode : mot de passe ou Google, sans adresse IP), gardé 30 jours. Seul l&apos;éditeur du jeu peut les voir, pour suivre la fréquentation et la sécurité des comptes.</li>
        <li><b>Sans compte :</b> ta progression reste uniquement dans ton navigateur (stockage local).</li>
      </ul>
      <h3>Pourquoi</h3>
      <p>Uniquement pour faire fonctionner le jeu : te connecter, sauvegarder ta progression, jouer en ligne, afficher le classement et lutter contre la triche. Pas de publicité, pas de revente de données, pas de cookies de suivi.</p>
      <p>Ton email ou ton téléphone ne servent à te contacter pour les nouveautés que si tu as coché l&apos;accord dans « Mon profil » ; tu peux le retirer quand tu veux. Ta date de naissance sert à vérifier l&apos;âge minimum et ton sexe à mieux adapter le jeu (par exemple les thèmes proposés).</p>
      <h3>Ce que voient les autres joueurs</h3>
      <p>Ton pseudo, ton avatar, ton cadre, ton Elo, tes statistiques de parties et ta présence en ligne (pour tes amis). Ton email n&apos;est jamais affiché.</p>
      <h3>Hébergement et prestataires</h3>
      <p>Les données sont hébergées par Cloudflare (serveurs pouvant se trouver hors du Maroc). La connexion Google est fournie par Google, selon sa propre politique de confidentialité.</p>
      <h3>Durée de conservation</h3>
      <p>Tant que ton compte existe. Sur demande, le compte et ses données sont supprimés.</p>
      <h3>Tes droits</h3>
      <p>Conformément à la loi marocaine n° 09-08 relative à la protection des données personnelles, tu peux demander l&apos;accès à tes données, leur rectification, leur suppression ou t&apos;opposer à leur traitement en écrivant à {CONTACT}.</p>
    </article>
  );
}

export function LegalDialog({ page, onClose }: { page: 'terms' | 'privacy'; onClose: () => void }) {
  return (
    <div className="overlay legal-overlay" onClick={onClose}>
      <div className="dialog panel legal-dialog" onClick={(e) => e.stopPropagation()}>
        {page === 'terms' ? <Terms /> : <Privacy />}
        <button className="btn btn-gold" onClick={onClose}>Fermer</button>
      </div>
    </div>
  );
}

// Écran d'entrée : il faut accepter pour accéder à l'application.
export function TermsGate({ children }: { children: React.ReactNode }) {
  const [ok, setOk] = useState(termsAccepted);
  const [read, setRead] = useState<'terms' | 'privacy' | null>(null);
  const [checked, setChecked] = useState(false);
  const [age, setAge] = useState(false);
  const [refused, setRefused] = useState(false);
  if (ok) return <>{children}</>;
  return (
    <main className="gate">
      <div className="panel gate-card">
        <img src="/icons/icon-192.png" alt="" className="gate-logo" />
        <h1>Bienvenue sur SHMD Chess</h1>
        {refused ? (
          <>
            <p>Pour utiliser SHMD Chess, il faut accepter les conditions d&apos;utilisation et la politique de confidentialité.</p>
            <button className="btn btn-gold" onClick={() => setRefused(false)}>Revenir</button>
          </>
        ) : (
          <>
            <p className="muted">Avant de jouer, lis et accepte nos règles. En bref :</p>
            <ul className="gate-summary">
              <li>♟️ Fair-play : pas de moteur, pas de triche, respect dans le chat.</li>
              <li>💎 Jetons, gemmes et objets sont virtuels, sans valeur en argent.</li>
              <li>🔒 Tes données servent uniquement au jeu, jamais revendues.</li>
            </ul>
            <label className="gate-check">
              <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
              <span>J&apos;ai lu et j&apos;accepte les <button type="button" onClick={() => setRead('terms')}>conditions d&apos;utilisation</button> et
                la <button type="button" onClick={() => setRead('privacy')}>politique de confidentialité</button>.</span>
            </label>
            <label className="gate-check">
              <input type="checkbox" checked={age} onChange={(e) => setAge(e.target.checked)} />
              <span>J&apos;ai 13 ans ou plus (ou l&apos;accord de mes parents).</span>
            </label>
            <div className="dialog-buttons">
              <button className="btn" onClick={() => setRefused(true)}>Refuser</button>
              <button className="btn btn-gold" disabled={!checked || !age} onClick={() => { acceptTerms(); setOk(true); }}>Accepter et entrer</button>
            </div>
          </>
        )}
      </div>
      {read && <LegalDialog page={read} onClose={() => setRead(null)} />}
    </main>
  );
}
