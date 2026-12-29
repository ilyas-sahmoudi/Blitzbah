import { useState } from 'react';
import './Book.css';

// « Le Grand Livre des échecs » : vendu en boutique contre des gemmes.
// Classement : liste FIDE (cadence classique) de décembre 2026.
const TOP100: [string, number, number][] = [
  ['Magnus Carlsen', 2804, 1990], ['Fabiano Caruana', 2792, 1992], ['Hikaru Nakamura', 2792, 1987], ['Javokhir Sindarov', 2782, 2005],
  ['Wei Yi', 2758, 1999], ['Wesley So', 2757, 1993], ['Alireza Firouzja', 2756, 2003], ['Anish Giri', 2756, 1994],
  ['Praggnanandhaa R', 2751, 2005], ['Nodirbek Abdusattorov', 2751, 2004], ['Vincent Keymer', 2750, 2004], ['Jan-Krzysztof Duda', 2740, 1998],
  ['Viswanathan Anand', 2739, 1969], ['Leinier Dominguez', 2732, 1983], ['Liem Le', 2731, 1991], ['Ian Nepomniachtchi', 2725, 1990],
  ['Arjun Erigaisi', 2724, 2003], ['Jorden van Foreest', 2722, 1999], ['Levon Aronian', 2720, 1982], ['Amin Tabatabaei', 2720, 2001],
  ['Ding Liren', 2719, 1992], ['Yagiz Kaan Erdogmus', 2719, 2011], ['Richard Rapport', 2715, 1996], ['Dmitry Andreikin', 2714, 1990],
  ['Maxime Vachier-Lagrave', 2712, 1990], ['Hans Niemann', 2712, 2003], ['Nihal Sarin', 2711, 2004], ['Gukesh Dommaraju', 2710, 2006],
  ['Shakhriyar Mamedyarov', 2707, 1985], ['Parham Maghsoodloo', 2705, 2000], ['Yu Yangyi', 2702, 1994], ['Nodirbek Yakubboev', 2698, 2002],
  ['Haik Martirosyan', 2695, 2000], ['Veselin Topalov', 2695, 1975], ['Vidit Gujrathi', 2693, 1994], ['Aydin Suleymanli', 2692, 2005],
  ['Vladimir Fedoseev', 2691, 1995], ['Teimour Radjabov', 2689, 1987], ['Wang Hao', 2687, 1989], ['Awonder Liang', 2685, 2003],
  ['Andrey Esipenko', 2684, 2002], ['Alexey Sarana', 2684, 2000], ['Samuel Sevian', 2684, 2000], ['Pranesh M', 2680, 2006],
  ['Aravindh Chithambaram', 2677, 1999], ['Jeffery Xiong', 2671, 2000], ['Pranav Venkatesh', 2666, 2006], ['David Howell', 2665, 1990],
  ['Volodar Murzin', 2664, 2006], ['Matthias Bluebaum', 2664, 1997], ['Vladislav Artemiev', 2663, 1998], ['Nikita Vitiugov', 2663, 1987],
  ['Peter Leko', 2663, 1979], ['Pavel Eljanov', 2662, 1983], ['Daniil Dubov', 2661, 1996], ['David Anton Guijarro', 2661, 1995],
  ['Bogdan-Daniel Deac', 2661, 2001], ['Frederik Svane', 2657, 2004], ['Pentala Harikrishna', 2657, 1986], ['Grigoriy Oparin', 2656, 1997],
  ['Karthikeyan Murali', 2655, 1999], ['Radoslaw Wojtaszek', 2655, 1987], ['Jose Martinez Alcantara', 2654, 1999], ['Alexander Morozevich', 2654, 1977],
  ['Shant Sargsyan', 2653, 2002], ['Aryan Tari', 2650, 1999], ['Ediz Gurel', 2649, 2008], ['Denis Lazavik', 2648, 2006],
  ['Igor Kovalenko', 2648, 1988], ['Rustam Kasimdzhanov', 2648, 1979], ['Sam Shankland', 2648, 1991], ["Marc'Andria Maurizzi", 2646, 2007],
  ['Bu Xiangzhi', 2646, 1985], ['Aryan Chopra', 2646, 2001], ['Mahammad Muradli', 2645, 2003], ['Ray Robson', 2645, 1994],
  ['Raunak Sadhwani', 2645, 2005], ['Abhimanyu Mishra', 2641, 2009], ['Ivan Saric', 2641, 1990], ['Robert Hovhannisyan', 2641, 1991],
  ['Boris Gelfand', 2640, 1968], ['Nikolas Theodorou', 2639, 2000], ['Alexander Onischuk', 2639, 1975], ['Gawain Jones', 2637, 1987],
  ['Andy Woodward', 2635, 2010], ['Aram Hakobyan', 2634, 2001], ['Vasyl Ivanchuk', 2634, 1969], ['Johan-Sebastian Christiansen', 2634, 1998],
  ['Mikhail Antipov', 2633, 1997], ['Lu Shanglei', 2632, 1995], ['Rauf Mamedov', 2632, 1988], ['Brandon Jacobson', 2631, 2003],
  ['Kirill Alekseenko', 2630, 1997], ['Jonas Buhl Bjerre', 2630, 2004], ['Dmitrij Kollars', 2628, 1999], ['Alexander Grischuk', 2628, 1983],
  ['Xu Xiangyu', 2628, 1999], ['Shamsiddin Vokhidov', 2627, 2002], ['Anton Korobov', 2626, 1985], ['Daniel Dardha', 2626, 2005],
];

const CHAPTERS: { title: string; body: React.ReactNode }[] = [
  { title: 'L\u2019échiquier', body: <>
    <p>On joue sur un plateau de 64 cases, 8 colonnes (a à h) et 8 rangées (1 à 8). La case en bas à droite de chaque joueur est blanche.</p>
    <p>Chaque camp a 16 pièces : 1 roi, 1 dame, 2 tours, 2 fous, 2 cavaliers et 8 pions. Les Blancs commencent sur les rangées 1 et 2, les Noirs sur les rangées 7 et 8. La dame se place sur la case de sa couleur (dame blanche en d1, dame noire en d8).</p>
    <p>Les Blancs jouent toujours le premier coup, puis chacun joue à tour de rôle, un coup à la fois.</p></> },
  { title: 'Les pièces', body: <>
    <p><b>Le roi</b> avance d&apos;une case dans n&apos;importe quelle direction. Il ne peut jamais aller sur une case attaquée.</p>
    <p><b>La dame</b> se déplace d&apos;autant de cases qu&apos;elle veut en ligne droite ou en diagonale.</p>
    <p><b>La tour</b> se déplace en ligne droite : horizontalement ou verticalement.</p>
    <p><b>Le fou</b> se déplace en diagonale et reste toute la partie sur les cases de sa couleur.</p>
    <p><b>Le cavalier</b> saute en « L » : deux cases dans un sens puis une case sur le côté. C&apos;est la seule pièce qui peut sauter par-dessus les autres.</p>
    <p><b>Le pion</b> avance d&apos;une case tout droit (ou de deux cases lors de son premier coup) et prend en diagonale, une case vers l&apos;avant. Il ne recule jamais.</p>
    <p>Une pièce prend en se plaçant sur la case d&apos;une pièce adverse, qui sort du jeu. Aucune pièce (sauf le cavalier) ne peut traverser une autre pièce.</p></> },
  { title: 'Coups spéciaux', body: <>
    <p><b>Le roque</b> : le roi va de deux cases vers une tour, et la tour passe de l&apos;autre côté du roi, en un seul coup. Conditions : ni le roi ni cette tour n&apos;ont bougé, aucune pièce entre eux, le roi n&apos;est pas en échec et ne traverse ni n&apos;atteint une case attaquée. Petit roque côté roi (O-O), grand roque côté dame (O-O-O).</p>
    <p><b>La prise en passant</b> : si un pion avance de deux cases et arrive à côté d&apos;un pion adverse, ce dernier peut le prendre comme s&apos;il n&apos;avait avancé que d&apos;une case. Seulement au coup suivant immédiatement.</p>
    <p><b>La promotion</b> : un pion qui atteint la dernière rangée devient au choix une dame, une tour, un fou ou un cavalier de sa couleur. On choisit presque toujours la dame.</p></> },
  { title: 'Échec et mat', body: <>
    <p>Le roi est <b>en échec</b> quand une pièce adverse l&apos;attaque. Il faut obligatoirement parer l&apos;échec : déplacer le roi, prendre la pièce qui attaque, ou s&apos;interposer. Il est interdit de jouer un coup qui laisse son roi en échec.</p>
    <p><b>Échec et mat</b> : le roi est en échec et aucun coup ne peut le sauver. La partie est terminée, celui qui fait mat gagne.</p>
    <p>On peut aussi gagner par <b>abandon</b> de l&apos;adversaire, ou au <b>temps</b> si sa pendule tombe à zéro.</p></> },
  { title: 'Les parties nulles', body: <>
    <p>Une partie est nulle (aucun gagnant) dans ces cas :</p>
    <ul>
      <li><b>Pat</b> : le joueur au trait n&apos;est pas en échec mais n&apos;a aucun coup légal.</li>
      <li><b>Accord</b> : les deux joueurs acceptent la nulle.</li>
      <li><b>Triple répétition</b> : la même position revient trois fois avec le même joueur au trait.</li>
      <li><b>Règle des 50 coups</b> : 50 coups de chaque camp sans prise ni mouvement de pion.</li>
      <li><b>Matériel insuffisant</b> : plus assez de pièces pour faire mat (roi contre roi, roi et fou contre roi, roi et cavalier contre roi…).</li>
      <li><b>Temps</b> : la pendule d&apos;un joueur tombe mais l&apos;autre ne peut plus faire mat.</li>
    </ul></> },
  { title: 'La pendule', body: <>
    <p>Chaque joueur a son propre temps. Quand on joue, on arrête sa pendule et celle de l&apos;adversaire démarre. Si ton temps tombe à zéro, tu perds (sauf si l&apos;adversaire ne peut plus faire mat).</p>
    <p>L&apos;<b>incrément</b> ajoute quelques secondes après chaque coup : « 5 + 3 » veut dire 5 minutes chacun et 3 secondes ajoutées par coup.</p>
    <p>Cadences : <b>bullet</b> (moins de 3 min), <b>blitz</b> (3 à 10 min), <b>rapide</b> (10 à 60 min), <b>classique</b> (plus d&apos;une heure).</p></> },
  { title: 'La notation', body: <>
    <p>La notation algébrique sert à écrire les coups. Chaque pièce a une lettre : R (roi), D (dame), T (tour), F (fou), C (cavalier) ; le pion n&apos;a pas de lettre. En anglais, comme dans SHMD Chess : K, Q, R, B, N.</p>
    <p>On écrit la pièce puis la case d&apos;arrivée : <b>Cf3</b> (cavalier en f3), <b>e4</b> (pion en e4). Une prise s&apos;écrit avec « x » : <b>Fxc6</b>. L&apos;échec avec « + », le mat avec « # », le roque O-O ou O-O-O, la promotion <b>e8=D</b>.</p></> },
  { title: 'Bien jouer', body: <>
    <p><b>Valeur des pièces</b> (approximative) : pion 1, cavalier 3, fou 3, tour 5, dame 9. Le roi n&apos;a pas de prix : le perdre, c&apos;est perdre la partie.</p>
    <p><b>Principes d&apos;ouverture</b> :</p>
    <ul>
      <li>Occupe le centre avec les pions (e4, d4).</li>
      <li>Sors vite les cavaliers et les fous.</li>
      <li>Roque tôt pour mettre ton roi à l&apos;abri.</li>
      <li>Ne sors pas la dame trop tôt et ne joue pas deux fois la même pièce sans raison.</li>
      <li>Relie tes tours et regarde toujours ce que menace le dernier coup adverse.</li>
    </ul></> },
  { title: 'Le classement Elo', body: <>
    <p>L&apos;Elo, inventé par Arpad Elo, mesure le niveau d&apos;un joueur. Battre un joueur mieux classé rapporte beaucoup de points ; perdre contre un joueur moins bien classé en fait perdre beaucoup.</p>
    <p>Dans SHMD Chess, tout le monde commence à 1200. Les gains sont plus grands pendant tes 20 premières parties classées, le temps de trouver ton vrai niveau.</p>
    <p>Repères : 1200 débutant confirmé, 1600 bon joueur de club, 2000 expert, 2500 grand maître, plus de 2700 élite mondiale.</p></> },
  { title: 'Top 100 mondial', body: <>
    <p className="muted">Classement FIDE, cadence classique, liste de décembre 2026. Tous grands maîtres.</p>
    <table className="top100">
      <thead><tr><th>#</th><th>Joueur</th><th>Elo</th><th>Né en</th></tr></thead>
      <tbody>{TOP100.map(([n, r, y], i) => <tr key={n}><td>{i + 1}</td><td>{n}</td><td>{r}</td><td>{y}</td></tr>)}</tbody>
    </table></> },
];

export function BookReader({ onClose }: { onClose: () => void }) {
  const [ch, setCh] = useState(0);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="book panel" onClick={(e) => e.stopPropagation()}>
        <aside className="book-toc">
          <h2>📖 Le Grand Livre des échecs</h2>
          {CHAPTERS.map((c, i) => (
            <button key={c.title} className={i === ch ? 'on' : ''} onClick={() => setCh(i)}>{i + 1}. {c.title}</button>
          ))}
        </aside>
        <article className="book-page">
          <h3>{ch + 1}. {CHAPTERS[ch].title}</h3>
          {CHAPTERS[ch].body}
          <div className="book-nav">
            <button className="btn" disabled={ch === 0} onClick={() => setCh(ch - 1)}>← Précédent</button>
            {ch < CHAPTERS.length - 1
              ? <button className="btn btn-gold" onClick={() => setCh(ch + 1)}>Suivant →</button>
              : <button className="btn btn-gold" onClick={onClose}>Fermer le livre</button>}
          </div>
        </article>
        <button className="book-close" onClick={onClose} aria-label="Fermer">✕</button>
      </div>
    </div>
  );
}
