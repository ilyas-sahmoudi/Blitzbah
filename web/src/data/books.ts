// Livres de la Bibliothèque : un par thème de l'appli, chacun avec un grand champion.
// Le livre Or est offert ; les autres se débloquent en battant un niveau de l'IA (Défi des 7 IA).
// Les textes sont écrits par Blitzbah : d'après les écrits et les parties des champions d'autrefois (domaine public),
// ou inspirés du style des champions d'aujourd'hui, qui n'en sont pas les auteurs.
// Chaque texte existe en français, en anglais et en darija. Les positions ont été vérifiées coup par coup.
import type { ThemeId } from '../store/theme';

export type BookLang = 'fr' | 'en' | 'ar';
type T = Record<BookLang, string>;

export interface Diagram { fen: string; caption: T; arrows?: string[] }   // flèches : « e2e4 »
export interface Chapter { title: T; body: Record<BookLang, string[]>; diagram?: Diagram }
export interface Champion {
  name: string;
  dates: T;
  role: T;
  line: T;                 // une phrase (d'après ses écrits) ou un fait de sa carrière
  lineKind: 'quote' | 'fact';
  source?: string;         // d'où vient la phrase
  era: 'ancien' | 'moderne';
  initials: string;
}
export interface ThemeBook {
  id: string;
  theme: ThemeId;
  icon: string;
  level: number | null;   // niveau de l'IA à battre pour l'ouvrir (null : offert)
  title: T;
  tagline: T;
  champion: Champion;
  chapters: Chapter[];
  tip: T;
}

// Mention en fin de livre
export const CREDIT: Record<'ancien' | 'moderne', T> = {
  ancien: {
    fr: 'Leçons écrites par Blitzbah d\u2019après les écrits et les parties de ce champion, aujourd\u2019hui dans le domaine public.',
    en: 'Lessons written by Blitzbah after this champion\u2019s writings and games, now in the public domain.',
    ar: 'دروس كتباتها Blitzbah على حساب الكتوبا والطروحا ديال هاد البطل، اللي ولاو ملك للجميع.',
  },
  moderne: {
    fr: 'Livre écrit par Blitzbah, inspiré du style et des parties de ce champion. Il n\u2019en est pas l\u2019auteur.',
    en: 'Book written by Blitzbah, inspired by this champion\u2019s style and games. He is not its author.',
    ar: 'كتاب كتباتو Blitzbah، مستوحى من الستيل والطروحا ديال هاد البطل. هو ماشي اللي كتبو.',
  },
};

export const BOOKS: ThemeBook[] = [
  // ---------- Or : Capablanca ----------
  {
    id: 'livre-or', theme: 'or', icon: '♔', level: null,
    title: { fr: 'Les bases, avec Capablanca', en: 'The basics, with Capablanca', ar: 'الأساسيات مع كاپابلانكا' },
    tagline: { fr: 'Les bons réflexes, comme le champion cubain les enseignait.', en: 'Good habits, the way the Cuban champion taught them.', ar: 'العادات المزيانين، بحال اللي كان كايعلمهم البطل الكوبي.' },
    champion: {
      name: 'José Raúl Capablanca', initials: 'JRC', era: 'ancien',
      dates: { fr: '1888 – 1942', en: '1888 – 1942', ar: '1888 – 1942' },
      role: { fr: 'Champion du monde de 1921 à 1927', en: 'World champion from 1921 to 1927', ar: 'بطل العالم من 1921 حتى 1927' },
      line: { fr: 'Un livre ne peut pas, à lui seul, apprendre à jouer.', en: 'A book cannot by itself teach how to play.', ar: 'الكتاب بوحدو ما يقدرش يعلمك تلعب.' },
      lineKind: 'quote', source: 'Chess Fundamentals, 1921',
    },
    chapters: [
      {
        title: { fr: 'Le centre d\u2019abord', en: 'The center first', ar: 'الوسط هو الأول' },
        body: {
          fr: ['Les quatre cases du milieu (e4, d4, e5, d5) sont le cœur de l\u2019échiquier. Une pièce au centre touche beaucoup plus de cases qu\u2019une pièce au bord.',
            'Commence par un pion central, puis sors tes pièces vers le milieu. Capablanca jouait simple : chaque coup doit servir à quelque chose.'],
          en: ['The four middle squares (e4, d4, e5, d5) are the heart of the board. A piece in the center reaches far more squares than a piece on the edge.',
            'Start with a central pawn, then bring your pieces toward the middle. Capablanca played simply: every move must have a purpose.'],
          ar: ['الخانات الأربعة ديال الوسط (e4، d4، e5، d5) هوما القلب ديال الرقعة. القطعة فـ الوسط كاتوصل لخانات كثر من اللي فـ الطرف.',
            'بدا ببيدق ديال الوسط، ومن بعد خرج القطع ديالك للوسط. كاپابلانكا كان كايلعب ساهل: كل حركة خاصها تكون عندها فايدة.'],
        },
        diagram: { fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
          caption: { fr: 'L\u2019Italienne : pions au centre, cavaliers et fous sortis vers le milieu.', en: 'The Italian: pawns in the center, knights and bishops aimed at the middle.', ar: 'الإيطالية: البيادق فـ الوسط، والعودا والفيلة خارجين للوسط.' },
          arrows: ['c4f7', 'f3e5'] },
      },
      {
        title: { fr: 'Sortir les pièces', en: 'Develop your pieces', ar: 'خرج القطع' },
        body: {
          fr: ['Les cavaliers et les fous d\u2019abord, la dame plus tard. Une pièce qui reste chez elle ne joue pas.',
            'Évite de jouer deux fois la même pièce dans l\u2019ouverture : pendant ce temps, l\u2019adversaire sort une nouvelle pièce.'],
          en: ['Knights and bishops first, the queen later. A piece that stays at home does not play.',
            'Avoid moving the same piece twice in the opening: meanwhile, your opponent brings out a new one.'],
          ar: ['العودا والفيلة الأولين، والوزير من بعد. القطعة اللي بقات فـ بلاصتها ما كاتلعبش.',
            'ما تحركش نفس القطعة جوج مرات فـ الافتتاح: فـ داك الوقت، الخصم كايخرج قطعة جديدة.'],
        },
      },
      {
        title: { fr: 'Le roque', en: 'Castling', ar: 'الروك' },
        body: {
          fr: ['Roquer met ton roi à l\u2019abri derrière ses pions et fait entrer une tour dans la partie. Deux bonnes choses en un seul coup.',
            'Roque tôt, en général avant le dixième coup, surtout quand le centre s\u2019ouvre.'],
          en: ['Castling tucks your king behind its pawns and brings a rook into play. Two good things in a single move.',
            'Castle early, usually before move ten, especially when the center opens up.'],
          ar: ['الروك كايخبي الملك ديالك ورا البيادق ديالو وكايدخل الطابية للعب. جوج حوايج مزيانين فـ حركة وحدة.',
            'دير الروك بكري، عادة قبل الحركة العاشرة، خصوصا ملي كايتحل الوسط.'],
        },
        diagram: { fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 6 5',
          caption: { fr: 'Les blancs ont roqué : le roi est à l\u2019abri, la tour f1 est prête.', en: 'White has castled: the king is safe, the f1 rook is ready.', ar: 'البيض دارو الروك: الملك فـ الأمان، والطابية ديال f1 واجدة.' } },
      },
      {
        title: { fr: 'Le mat avec la tour', en: 'Mate with the rook', ar: 'الماط بالطابية' },
        body: {
          fr: ['Capablanca commençait par les fins de partie les plus simples. Roi et tour contre roi : il faut savoir le gagner les yeux fermés.',
            'Le roi pousse le roi adverse vers le bord, la tour coupe les lignes. Quand les deux rois se font face, la tour donne le mat sur le bord.'],
          en: ['Capablanca started with the simplest endings. King and rook against king: you must be able to win it with your eyes closed.',
            'Your king pushes the enemy king to the edge while the rook cuts off the lines. When the kings face each other, the rook mates on the edge.'],
          ar: ['كاپابلانكا كان كايبدا بالنهايات الساهلين. ملك وطابية ضد ملك: خاصك تعرف تربحها وعينيك مسدودين.',
            'الملك ديالك كايدفع الملك ديال الخصم للطرف، والطابية كاتقطع الخطوط. ملي الملكين كايتقابلو، الطابية كاتدير الماط فـ الطرف.'],
        },
        diagram: { fen: '4k3/8/4K3/8/8/8/8/R7 w - - 0 1',
          caption: { fr: 'Les blancs jouent Ta8 : échec et mat.', en: 'White plays Ra8: checkmate.', ar: 'البيض كايلعبو Ta8: إشيك ماط.' }, arrows: ['a1a8'] },
      },
      {
        title: { fr: 'Ce que valent les pièces', en: 'What the pieces are worth', ar: 'شحال كاتسوا القطع' },
        body: {
          fr: ['Pour compter : pion 1, cavalier 3, fou 3, tour 5, dame 9. Le roi n\u2019a pas de prix : le perdre, c\u2019est perdre la partie.',
            'Avant d\u2019échanger, compte. Donner une tour pour un cavalier, c\u2019est perdre deux points, sauf si cela mène au mat.'],
          en: ['To count: pawn 1, knight 3, bishop 3, rook 5, queen 9. The king is priceless: losing it means losing the game.',
            'Before trading, count. Giving a rook for a knight loses two points, unless it leads to mate.'],
          ar: ['باش تحسب: البيدق 1، العود 3، الفيل 3، الطابية 5، الوزير 9. الملك ما عندوش ثمن: إلا مشا، مشات الطرح.',
            'قبل ما تبدل، حسب. تعطي طابية فـ عود، راك خسرتي جوج نقط، إلا إلا كانت غادي توصلك للماط.'],
        },
      },
      {
        title: { fr: 'Penser à la fin dès le début', en: 'Think about the end from the start', ar: 'فكر فـ النهاية من البداية' },
        body: {
          fr: ['Capablanca conseillait d\u2019étudier les fins de partie très tôt : c\u2019est là qu\u2019on apprend ce que vaut vraiment chaque pièce.',
            'Un pion de plus au début paraît petit. À la fin, quand il ne reste que les rois, ce pion devient une dame.'],
          en: ['Capablanca advised studying endgames very early: that is where you learn what each piece is really worth.',
            'One extra pawn looks small at the start. At the end, when only the kings remain, that pawn becomes a queen.'],
          ar: ['كاپابلانكا كان كاينصح تقرا النهايات بكري: تما كاتعرف شحال كاتسوا كل قطعة بصح.',
            'بيدق زايد فـ البداية كايبان صغير. فـ النهاية، ملي كايبقاو غير الملوك، داك البيدق كايولي وزير.'],
        },
      },
    ],
    tip: { fr: 'Avant chaque coup, demande-toi : quelle pièce n\u2019est pas encore sortie ?', en: 'Before each move, ask yourself: which piece hasn\u2019t come out yet?', ar: 'قبل كل حركة، سول راسك: شمن قطعة مازال ما خرجاتش؟' },
  },

  // ---------- Rose : Steinitz ----------
  {
    id: 'livre-rose', theme: 'rose', icon: '♕', level: 1,
    title: { fr: 'Protéger ta dame, avec Steinitz', en: 'Protect your queen, with Steinitz', ar: 'حمي الوزير ديالك مع شتاينيتز' },
    tagline: { fr: 'La défense solide du premier champion du monde.', en: 'The solid defense of the first world champion.', ar: 'الدفاع الصحيح ديال أول بطل للعالم.' },
    champion: {
      name: 'Wilhelm Steinitz', initials: 'WS', era: 'ancien',
      dates: { fr: '1836 – 1900', en: '1836 – 1900', ar: '1836 – 1900' },
      role: { fr: 'Premier champion du monde officiel (1886 – 1894)', en: 'First official world champion (1886 – 1894)', ar: 'أول بطل رسمي للعالم (1886 – 1894)' },
      line: { fr: 'Le roi est une pièce forte, en attaque comme en défense.', en: 'The king is a strong piece, in attack as in defense.', ar: 'الملك قطعة قوية، فـ الهجوم وفـ الدفاع.' },
      lineKind: 'quote', source: 'd\u2019après The Modern Chess Instructor, 1889',
    },
    chapters: [
      {
        title: { fr: 'Ne sors pas ta dame trop tôt', en: 'Don\u2019t bring your queen out too early', ar: 'ما تخرجش الوزير بكري' },
        body: {
          fr: ['La dame est ta pièce la plus forte, donc la plus chassée. Sortie trop tôt, elle se fait attaquer par des pièces moins chères, et tu perds du temps à la sauver.',
            'Steinitz construisait d\u2019abord une position solide. La dame sortait quand le terrain était prêt.'],
          en: ['The queen is your strongest piece, so the most hunted. Brought out too early, cheaper pieces attack it and you waste time saving it.',
            'Steinitz first built a solid position. The queen came out once the ground was ready.'],
          ar: ['الوزير هو أقوى قطعة عندك، داكشي علاش كايتلاحق كثر. إلا خرجتيه بكري، القطع الرخاص كايهجمو عليه وكاتضيع الوقت باش تنقذو.',
            'شتاينيتز كان كايبني الأول بوزيسيون صحيحة. الوزير كان كايخرج ملي الأرض تكون واجدة.'],
        },
        diagram: { fen: 'r1bqkb1r/pppp1p1p/2n2np1/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 2 5',
          caption: { fr: 'La dame blanche est sortie au 2e coup : les noirs se développent en la chassant.', en: 'White\u2019s queen came out on move 2: Black develops while chasing it.', ar: 'الوزير الأبيض خرج فـ الحركة 2: الكحلين كايخرجو القطع وهوما كايلاحقوه.' } },
      },
      {
        title: { fr: 'Le clouage sur la dame', en: 'The pin on the queen', ar: 'التثبيت على الوزير' },
        body: {
          fr: ['Quand une pièce se trouve entre un fou adverse et ta dame, elle est clouée : si elle bouge, ta dame tombe.',
            'Repère ces lignes. Tu peux déclouer en reculant la dame, en mettant une pièce entre les deux, ou en chassant le fou.'],
          en: ['When a piece stands between an enemy bishop and your queen, it is pinned: if it moves, your queen falls.',
            'Spot those lines. You can unpin by moving the queen back, putting a piece in between, or chasing the bishop.'],
          ar: ['ملي كاتكون شي قطعة بين فيل الخصم والوزير ديالك، راها مثبتة: إلا تحركات، الوزير ديالك كايطيح.',
            'عقل على هاد الخطوط. تقدر تحيد التثبيت إلا رجعتي الوزير، ولا حطيتي قطعة بيناتهم، ولا لاحقتي الفيل.'],
        },
        diagram: { fen: 'rnbqkb1r/ppp2ppp/4pn2/3p2B1/2PP4/2N5/PP2PPPP/R2QKBNR b KQkq - 3 4',
          caption: { fr: 'Le fou g5 cloue le cavalier f6 sur la dame d8.', en: 'The g5 bishop pins the f6 knight to the d8 queen.', ar: 'الفيل ديال g5 مثبت العود ديال f6 على الوزير ديال d8.' }, arrows: ['g5d8'] },
      },
      {
        title: { fr: 'Avant chaque coup : qu\u2019attaque-t-il ?', en: 'Before each move: what does it attack?', ar: 'قبل كل حركة: شنو كايهاجم؟' },
        body: {
          fr: ['Après chaque coup adverse, pose-toi trois questions : qu\u2019est-ce qui est attaqué ? qu\u2019est-ce qui menace d\u2019être attaqué ? qu\u2019est-ce qui n\u2019est plus défendu ?',
            'Beaucoup de dames sont perdues sans aucune combinaison, simplement parce qu\u2019on n\u2019a pas regardé.'],
          en: ['After each opponent\u2019s move, ask three questions: what is attacked? what is about to be attacked? what is no longer defended?',
            'Many queens are lost without any combination, simply because nobody looked.'],
          ar: ['من بعد كل حركة ديال الخصم، سول راسك تلاتة ديال الأسئلة: شنو مهاجم؟ شنو غادي يتهاجم؟ شنو ما بقاش محمي؟',
            'بزاف ديال الوزراء كايمشيو بلا حتى كومبينازون، غير حيت ما شافش اللاعب.'],
        },
      },
      {
        title: { fr: 'Accumuler les petits avantages', en: 'Pile up small advantages', ar: 'جمع الأفضليات الصغار' },
        body: {
          fr: ['L\u2019idée de Steinitz : on ne gagne pas d\u2019un seul coup de génie. On additionne de petits plus : une meilleure case, un pion faible chez l\u2019adversaire, une colonne ouverte.',
            'Quand ces petits plus deviennent assez nombreux, l\u2019attaque arrive presque toute seule.'],
          en: ['Steinitz\u2019s idea: you don\u2019t win with one stroke of genius. You add up small pluses: a better square, a weak enemy pawn, an open file.',
            'When those small pluses are numerous enough, the attack comes almost by itself.'],
          ar: ['الفكرة ديال شتاينيتز: ما كاتربحش بضربة وحدة ديال العبقرية. كاتجمع حوايج صغار: خانة حسن، بيدق ضعيف عند الخصم، عمود محلول.',
            'ملي هاد الحوايج الصغار كايكثرو، الهجوم كايجي بوحدو تقريبا.'],
        },
      },
      {
        title: { fr: 'La dame aime les cases sûres', en: 'The queen loves safe squares', ar: 'الوزير كايبغي الخانات الآمنة' },
        body: {
          fr: ['Une bonne case pour la dame est une case qu\u2019aucun pion ni aucune pièce mineure ne peut attaquer facilement.',
            'Au centre et trop tôt, elle se fait harceler. Un peu en retrait, elle soutient toutes tes pièces et frappe au bon moment.'],
          en: ['A good square for the queen is one that no pawn or minor piece can easily attack.',
            'In the center too early, it gets harassed. A little behind, it supports all your pieces and strikes at the right moment.'],
          ar: ['الخانة المزيانة للوزير هي اللي ما يقدر يهاجمها حتى بيدق ولا قطعة صغيرة بالساهل.',
            'فـ الوسط وبكري، كايتقلق بزاف. شوية لورا، كايعاون كاع القطع ديالك وكايضرب فـ الوقت المناسب.'],
        },
      },
      {
        title: { fr: 'Le roi, une pièce forte', en: 'The king, a strong piece', ar: 'الملك، قطعة قوية' },
        body: {
          fr: ['Steinitz montrait que le roi n\u2019est pas seulement une pièce à cacher. Quand les dames sont échangées, il sort et se bat comme une vraie pièce.',
            'En finale, un roi au centre vaut souvent une pièce de plus. Ne le laisse pas dans son coin.'],
          en: ['Steinitz showed that the king is not just a piece to hide. Once queens are traded, it comes out and fights like a real piece.',
            'In the endgame, a central king is often worth an extra piece. Don\u2019t leave it in its corner.'],
          ar: ['شتاينيتز بين بلي الملك ماشي غير قطعة تخبيها. ملي كايتبدلو الوزراء، كايخرج وكايتقاتل بحال شي قطعة بصح.',
            'فـ النهاية، الملك فـ الوسط كايسوا عادة بحال قطعة زايدة. ما تخليهش فـ القنت ديالو.'],
        },
        diagram: { fen: '8/pp3k2/8/8/4K3/8/PP6/8 w - - 0 1',
          caption: { fr: 'Plus de dames : les rois montent au centre.', en: 'No more queens: the kings march to the center.', ar: 'ما بقاوش الوزراء: الملوك كايطلعو للوسط.' } },
      },
    ],
    tip: { fr: 'Ta dame est attaquée ? Cherche d\u2019abord une case où elle attaque à son tour.', en: 'Queen attacked? First look for a square where it attacks back.', ar: 'الوزير ديالك مهاجم؟ قلب الأول على خانة فين يهاجم هو حتى هو.' },
  },

  // ---------- Noir mat : Morphy ----------
  {
    id: 'livre-noir', theme: 'noir', icon: '♞', level: 2,
    title: { fr: 'Les pièges, avec Morphy', en: 'Traps, with Morphy', ar: 'الفخاخ مع مورفي' },
    tagline: { fr: 'Les coups qui gagnent du matériel, ou la partie.', en: 'Moves that win material, or the game.', ar: 'الحركات اللي كاتربح الماتيريال، ولا الطرح كاملة.' },
    champion: {
      name: 'Paul Morphy', initials: 'PM', era: 'ancien',
      dates: { fr: '1837 – 1884', en: '1837 – 1884', ar: '1837 – 1884' },
      role: { fr: 'Le meilleur joueur du monde vers 1858', en: 'The best player in the world around 1858', ar: 'أحسن لاعب فـ العالم تقريبا فـ 1858' },
      line: { fr: 'La partie de l\u2019Opéra, Paris, 1858 : mat en 17 coups.', en: 'The Opera Game, Paris, 1858: mate in 17 moves.', ar: 'طرح الأوبرا، پاريس، 1858: ماط فـ 17 حركة.' },
      lineKind: 'fact',
    },
    chapters: [
      {
        title: { fr: 'La fourchette', en: 'The fork', ar: 'الفرشيطة' },
        body: {
          fr: ['Une pièce attaque deux cibles en même temps. L\u2019adversaire ne peut en sauver qu\u2019une.',
            'Le cavalier est le roi des fourchettes : il saute et attaque des cases que les autres pièces ne voient pas venir.'],
          en: ['One piece attacks two targets at once. The opponent can only save one.',
            'The knight is the king of forks: it jumps and hits squares other pieces don\u2019t see coming.'],
          ar: ['قطعة وحدة كاتهاجم جوج ديال الأهداف فـ نفس الوقت. الخصم ما يقدر ينقذ غير واحد.',
            'العود هو الملك ديال الفرشيطة: كاينقز وكايضرب خانات ما كاتشوفهمش القطع الأخرى جايين.'],
        },
        diagram: { fen: 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1',
          caption: { fr: 'Cc7+ attaque le roi et la tour : la tour a8 tombe.', en: 'Nc7+ hits the king and the rook: the a8 rook falls.', ar: 'Cc7+ كايهاجم الملك والطابية: الطابية ديال a8 كاتطيح.' }, arrows: ['b5c7', 'c7e8', 'c7a8'] },
      },
      {
        title: { fr: 'Le clouage', en: 'The pin', ar: 'التثبيت' },
        body: {
          fr: ['Une pièce clouée ne peut pas bouger sans laisser prendre une pièce plus importante derrière elle. Contre le roi, elle ne peut même plus bouger du tout.',
            'Une pièce clouée est une cible : attaque-la une deuxième fois, elle ne peut pas fuir.'],
          en: ['A pinned piece can\u2019t move without exposing a more important piece behind it. Pinned to the king, it can\u2019t move at all.',
            'A pinned piece is a target: attack it a second time, it can\u2019t run away.'],
          ar: ['القطعة المثبتة ما تقدرش تتحرك بلا ما تخلي قطعة أهم من وراها تتاكل. إلا كانت مثبتة على الملك، ما تقدرش تتحرك نهائيا.',
            'القطعة المثبتة هدف: هاجمها مرة ثانية، ما تقدرش تهرب.'],
        },
      },
      {
        title: { fr: 'Le coup du berger', en: 'Scholar\u2019s mate', ar: 'ماط الراعي' },
        body: {
          fr: ['La dame et le fou visent ensemble la case f7, défendue seulement par le roi. Si les noirs ne voient rien, c\u2019est mat en quatre coups.',
            'Pour l\u2019éviter : défends f7 (par exemple avec la dame ou un pion g6 au bon moment) et ne laisse pas la dame blanche entrer.'],
          en: ['Queen and bishop aim together at f7, defended only by the king. If Black sees nothing, it\u2019s mate in four moves.',
            'To avoid it: defend f7 (for example with the queen or a timely g6) and don\u2019t let White\u2019s queen in.'],
          ar: ['الوزير والفيل كايشوفو مع بعض للخانة f7، اللي ما حاميها غير الملك. إلا الكحلين ما شافو والو، راه ماط فـ أربعة ديال الحركات.',
            'باش تتفاداه: حمي f7 (مثلا بالوزير ولا ب g6 فـ الوقت المناسب) وما تخليش الوزير الأبيض يدخل.'],
        },
        diagram: { fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
          caption: { fr: 'Les noirs ont joué Cf6 ? : Dxf7 est mat.', en: 'Black played Nf6?: Qxf7 is mate.', ar: 'الكحلين لعبو Cf6؟: Dxf7 ماط.' }, arrows: ['h5f7', 'c4f7'] },
      },
      {
        title: { fr: 'Le mat du couloir', en: 'The back-rank mate', ar: 'ماط الكولوار' },
        body: {
          fr: ['Le roi a roqué, ses trois pions n\u2019ont pas bougé : il n\u2019a plus de case pour fuir. Une tour ou une dame sur la dernière rangée, et c\u2019est fini.',
            'Pense à donner de l\u2019air à ton roi en avançant un pion (h3 ou g3) quand tu as le temps.'],
          en: ['The king has castled and its three pawns haven\u2019t moved: it has no escape square. A rook or queen on the last rank, and it\u2019s over.',
            'Remember to give your king air by pushing a pawn (h3 or g3) when you have time.'],
          ar: ['الملك دار الروك، والبيادق التلاتة ديالو ما تحركوش: ما بقاتش عندو خانة يهرب ليها. طابية ولا وزير فـ الصف الأخير، وسالات.',
            'عقل تعطي الهوا للملك ديالك وتقدم بيدق (h3 ولا g3) ملي يكون عندك الوقت.'],
        },
        diagram: { fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1',
          caption: { fr: 'Ta8 : mat du couloir.', en: 'Ra8: back-rank mate.', ar: 'Ta8: ماط الكولوار.' }, arrows: ['a1a8'] },
      },
      {
        title: { fr: 'Les pièces avant le matériel', en: 'Pieces before material', ar: 'القطع قبل الماتيريال' },
        body: {
          fr: ['Morphy sortait toutes ses pièces très vite et ouvrait le jeu. Pendant que l\u2019adversaire ramassait un pion, il préparait déjà l\u2019attaque.',
            'Un pion pris en retard de développement coûte souvent la partie. Compte les pièces sorties, pas seulement les pions.'],
          en: ['Morphy developed all his pieces very fast and opened the game. While the opponent grabbed a pawn, he was already preparing the attack.',
            'A pawn won while falling behind in development often costs the game. Count developed pieces, not just pawns.'],
          ar: ['مورفي كان كايخرج كاع القطع ديالو بالزربة وكايحل اللعب. فـ الوقت اللي الخصم كايشد بيدق، هو كان واجد الهجوم.',
            'بيدق شديتيه وانت معطل فـ خروج القطع كايخسرك الطرح بزاف ديال المرات. حسب القطع اللي خرجو، ماشي غير البيادق.'],
        },
      },
      {
        title: { fr: 'La partie de l\u2019Opéra', en: 'The Opera Game', ar: 'طرح الأوبرا' },
        body: {
          fr: ['Paris, 1858 : à l\u2019opéra, Morphy joue contre le duc de Brunswick et le comte Isouard, qui jouent ensemble.',
            'Il sacrifie un cavalier, puis une tour, puis la dame pour finir par un mat avec sa dernière tour : 17. Td8#. Toutes ses pièces ont joué, celles des noirs presque jamais.'],
          en: ['Paris, 1858: at the opera, Morphy plays the Duke of Brunswick and Count Isouard, who play together.',
            'He sacrifices a knight, then a rook, then the queen, and mates with his last rook: 17. Rd8#. All his pieces played; Black\u2019s hardly ever did.'],
          ar: ['پاريس، 1858: فـ الأوبرا، مورفي كايلعب ضد الدوق ديال برونزويك والكونت إيزوار، اللي كانو كايلعبو مع بعض.',
            'ضحى بعود، من بعد بطابية، من بعد بالوزير، وسالا بماط بالطابية الأخيرة ديالو: 17. Td8#. كاع القطع ديالو لعبو، وديال الكحلين تقريبا والو.'],
        },
        diagram: { fen: '1n1Rkb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/2K5 b k - 1 17',
          caption: { fr: 'Position finale : 17. Td8#.', en: 'Final position: 17. Rd8#.', ar: 'البوزيسيون الأخيرة: 17. Td8#.' } },
      },
    ],
    tip: { fr: 'Avant de jouer, cherche les échecs, les prises et les menaces : les tiennes et les siennes.', en: 'Before you move, look for checks, captures and threats: yours and theirs.', ar: 'قبل ما تلعب، قلب على الإشيكات، الأكلات والتهديدات: ديالك وديالو.' },
  },

  // ---------- Argent : Carlsen ----------
  {
    id: 'livre-argent', theme: 'argent', icon: '♜', level: 3,
    title: { fr: 'Les finales, dans le style de Carlsen', en: 'Endgames, in Carlsen\u2019s style', ar: 'النهايات بالستيل ديال كارلسن' },
    tagline: { fr: 'Transformer un petit avantage en victoire.', en: 'Turn a small edge into a win.', ar: 'بدل أفضلية صغيرة لربحة.' },
    champion: {
      name: 'Magnus Carlsen', initials: 'MC', era: 'moderne',
      dates: { fr: 'Né en 1990', en: 'Born 1990', ar: 'تزاد فـ 1990' },
      role: { fr: 'Champion du monde de 2013 à 2023', en: 'World champion from 2013 to 2023', ar: 'بطل العالم من 2013 حتى 2023' },
      line: { fr: 'Champion du monde cinq fois : 2013, 2014, 2016, 2018 et 2021.', en: 'Five-time world champion: 2013, 2014, 2016, 2018 and 2021.', ar: 'بطل العالم خمسة ديال المرات: 2013، 2014، 2016، 2018 و2021.' },
      lineKind: 'fact',
    },
    chapters: [
      {
        title: { fr: 'Jouer jusqu\u2019au bout', en: 'Play until the end', ar: 'لعب حتى للخر' },
        body: {
          fr: ['Carlsen est connu pour gagner des positions que tout le monde croyait égales. Là où d\u2019autres acceptent la nulle, il continue souvent à poser des petits problèmes.',
            'Une position calme n\u2019est pas une position finie. Tant qu\u2019il reste des pions, il reste des chances.'],
          en: ['Carlsen is known for winning positions everyone thought were equal. Where others accept a draw, he often keeps asking small questions.',
            'A quiet position is not a finished one. As long as pawns remain, chances remain.'],
          ar: ['كارلسن معروف بلي كايربح بوزيسيونات كولشي كان كايظن بلي متعادلين. فين الآخرين كايقبلو التعادل، هو عادة كايبقى يطرح مشاكل صغار.',
            'البوزيسيون الهادية ماشي بوزيسيون سالات. ما دام بقاو البيادق، باقين الفرص.'],
        },
      },
      {
        title: { fr: 'Le roi se réveille', en: 'The king wakes up', ar: 'الملك كايفيق' },
        body: {
          fr: ['En finale, le roi devient une pièce d\u2019attaque. Il soutient ses pions et bloque ceux de l\u2019adversaire.',
            'Premier réflexe quand les dames disparaissent : amener le roi vers le centre.'],
          en: ['In the endgame, the king becomes an attacking piece. It escorts its pawns and blocks the opponent\u2019s.',
            'First reflex once the queens are gone: bring the king to the center.'],
          ar: ['فـ النهاية، الملك كايولي قطعة ديال الهجوم. كايعاون البيادق ديالو وكايوقف ديال الخصم.',
            'أول حاجة ملي كايمشيو الوزراء: جيب الملك للوسط.'],
        },
      },
      {
        title: { fr: 'L\u2019opposition', en: 'The opposition', ar: 'المعارضة' },
        body: {
          fr: ['Deux rois face à face, une case entre eux : celui qui doit jouer doit céder le passage. L\u2019autre a l\u2019opposition.',
            'Avec roi et pion contre roi, avoir l\u2019opposition décide souvent si le pion va à dame ou si c\u2019est nulle.'],
          en: ['Two kings face to face, one square apart: the side to move must give way. The other side has the opposition.',
            'With king and pawn against king, having the opposition often decides whether the pawn queens or it\u2019s a draw.'],
          ar: ['جوج ملوك وجه لوجه، بيناتهم خانة وحدة: اللي عندو الدور خاصو يخلي الطريق. الآخر عندو المعارضة.',
            'فـ ملك وبيدق ضد ملك، المعارضة هي اللي كاتقرر عادة واش البيدق غادي يولي وزير ولا تعادل.'],
        },
        diagram: { fen: '8/8/4k3/8/4K3/8/4P3/8 b - - 0 1',
          caption: { fr: 'Trait aux noirs : les blancs ont l\u2019opposition, le roi noir doit reculer.', en: 'Black to move: White has the opposition, Black\u2019s king must give ground.', ar: 'الدور للكحلين: البيض عندهم المعارضة، والملك الكحل خاصو يرجع.' } },
      },
      {
        title: { fr: 'La règle du carré', en: 'The rule of the square', ar: 'قاعدة المربع' },
        body: {
          fr: ['Pour savoir si ton roi rattrape un pion : dessine un carré depuis le pion jusqu\u2019à sa case de promotion. Si ton roi peut entrer dans ce carré, il l\u2019attrape.',
            'Ce calcul prend deux secondes et évite de longues réflexions.'],
          en: ['To know if your king catches a pawn: draw a square from the pawn to its promotion square. If your king can step into it, it catches the pawn.',
            'This takes two seconds and saves long calculations.'],
          ar: ['باش تعرف واش الملك ديالك غادي يلحق بيدق: رسم مربع من البيدق حتى لخانة الترقية ديالو. إلا الملك ديالك قدر يدخل للمربع، غادي يشدو.',
            'هاد الحساب كاياخد جوج ثواني وكايوفر عليك تفكير طويل.'],
        },
        diagram: { fen: '7k/8/8/p7/4K3/8/8/8 w - - 0 1',
          caption: { fr: 'Le roi blanc est dans le carré a5-e5-e1-a1 : il rattrape le pion.', en: 'White\u2019s king is inside the a5-e5-e1-a1 square: it catches the pawn.', ar: 'الملك الأبيض داخل المربع a5-e5-e1-a1: غادي يلحق البيدق.' }, arrows: ['e4d4'] },
      },
      {
        title: { fr: 'La tour derrière le pion passé', en: 'The rook behind the passed pawn', ar: 'الطابية ورا البيدق الحر' },
        body: {
          fr: ['Une tour placée derrière un pion passé le pousse sans jamais le gêner. Plus le pion avance, plus la tour devient active.',
            'Devant le pion, au contraire, la tour se retrouve vite enfermée.'],
          en: ['A rook behind a passed pawn pushes it without ever getting in its way. The further the pawn goes, the more active the rook gets.',
            'In front of the pawn, the rook quickly gets boxed in.'],
          ar: ['الطابية اللي ورا بيدق حر كاتدفعو بلا ما تحبسو. كلما زاد البيدق، كلما الطابية كاتولي نشيطة كثر.',
            'إلا كانت قدام البيدق، الطابية كاتتحبس بالزربة.'],
        },
        diagram: { fen: 'r7/6k1/8/P7/8/8/6K1/R7 w - - 0 1',
          caption: { fr: 'La tour a1 est derrière le pion : la tour noire a8 est coincée devant.', en: 'The a1 rook is behind the pawn: Black\u2019s a8 rook is stuck in front.', ar: 'الطابية ديال a1 ورا البيدق: والطابية الكحلة ديال a8 محبوسة قدامو.' } },
      },
      {
        title: { fr: 'Échanger au bon moment', en: 'Trade at the right moment', ar: 'بدل فـ الوقت المناسب' },
        body: {
          fr: ['Avec un pion de plus, échange les pièces, pas les pions : moins il y a de pièces, plus ce pion compte.',
            'Si tu as un pion de moins, garde les pièces sur l\u2019échiquier et cherche l\u2019activité.'],
          en: ['A pawn up? Trade pieces, not pawns: the fewer pieces left, the more that pawn counts.',
            'A pawn down? Keep pieces on the board and look for activity.'],
          ar: ['عندك بيدق زايد؟ بدل القطع، ماشي البيادق: كلما قلو القطع، كلما داك البيدق كايسوا كثر.',
            'ناقصك بيدق؟ خلي القطع فـ الرقعة وقلب على اللعب النشيط.'],
        },
      },
    ],
    tip: { fr: 'En finale, chaque temps compte : compte les coups avant de lancer ton pion.', en: 'In the endgame every tempo counts: count the moves before pushing your pawn.', ar: 'فـ النهاية كل حركة كاتحسب: حسب الحركات قبل ما تدفع البيدق ديالك.' },
  },

  // ---------- Bleu roi : Kasparov ----------
  {
    id: 'livre-bleu', theme: 'bleu', icon: '♚', level: 4,
    title: { fr: 'Battre la machine, avec Kasparov', en: 'Beat the machine, with Kasparov', ar: 'غلب الماكينة مع كاسپاروڤ' },
    tagline: { fr: 'Les leçons du grand duel entre l\u2019homme et l\u2019ordinateur.', en: 'Lessons from the great duel between man and computer.', ar: 'دروس من المواجهة الكبيرة بين الإنسان والحاسوب.' },
    champion: {
      name: 'Garry Kasparov', initials: 'GK', era: 'moderne',
      dates: { fr: 'Né en 1963', en: 'Born 1963', ar: 'تزاد فـ 1963' },
      role: { fr: 'Champion du monde de 1985 à 2000', en: 'World champion from 1985 to 2000', ar: 'بطل العالم من 1985 حتى 2000' },
      line: { fr: 'Contre Deep Blue : gagne 4 – 2 en 1996, perd 3½ – 2½ en 1997.', en: 'Against Deep Blue: won 4 – 2 in 1996, lost 3½ – 2½ in 1997.', ar: 'ضد ديپ بلو: ربح 4 – 2 فـ 1996، وخسر 3½ – 2½ فـ 1997.' },
      lineKind: 'fact',
    },
    chapters: [
      {
        title: { fr: 'Le duel de 1996 et 1997', en: 'The 1996 and 1997 duel', ar: 'المواجهة ديال 1996 و1997' },
        body: {
          fr: ['En 1996 à Philadelphie, Kasparov, champion du monde, affronte Deep Blue, l\u2019ordinateur d\u2019IBM. Il perd la première partie, puis gagne le match 4 à 2.',
            'En 1997 à New York, la machine, améliorée, gagne la revanche 3½ à 2½. C\u2019est la première fois qu\u2019un champion du monde en titre perd un match contre un ordinateur, dans des conditions de tournoi.'],
          en: ['In 1996 in Philadelphia, world champion Kasparov faces Deep Blue, IBM\u2019s computer. He loses the first game, then wins the match 4 to 2.',
            'In 1997 in New York, the improved machine wins the rematch 3½ to 2½. It is the first time a reigning world champion loses a match to a computer under tournament conditions.'],
          ar: ['فـ 1996 فـ فيلادلفيا، كاسپاروڤ، بطل العالم، كايلعب ضد ديپ بلو، الحاسوب ديال IBM. خسر الطرح الأولى، ومن بعد ربح الماتش 4 ل 2.',
            'فـ 1997 فـ نيويورك، الماكينة تحسنات وربحات الرجوع 3½ ل 2½. هادي أول مرة بطل العالم كايخسر ماتش ضد حاسوب فـ ظروف ديال الدوري.'],
        },
      },
      {
        title: { fr: 'Ce que voit la machine', en: 'What the machine sees', ar: 'شنو كاتشوف الماكينة' },
        body: {
          fr: ['L\u2019IA calcule énormément de coups, sans fatigue et sans peur. Dans une position ouverte, pleine de prises et d\u2019échecs, elle est presque imbattable.',
            'Mais elle juge à partir d\u2019une évaluation : quand le plan est long et lent, elle peut mal choisir.'],
          en: ['The AI calculates a huge number of moves, without fatigue or fear. In an open position full of captures and checks, it is nearly unbeatable.',
            'But it judges from an evaluation: when the plan is long and slow, it can choose badly.'],
          ar: ['الذكاء الاصطناعي كايحسب بزاف ديال الحركات، بلا عيا وبلا خوف. فـ بوزيسيون محلولة عامرة بالأكلات والإشيكات، تقريبا ما كايتغلبش.',
            'ولكن كايحكم بالتقييم: ملي تكون الخطة طويلة وبطيئة، يقدر يختار غالط.'],
        },
      },
      {
        title: { fr: 'Fermer le jeu', en: 'Close the position', ar: 'سد اللعب' },
        body: {
          fr: ['Contre les ordinateurs, les forts joueurs cherchaient souvent des positions fermées : chaînes de pions bloquées, peu de lignes ouvertes.',
            'Là, ce qui compte, c\u2019est le plan : quel côté attaquer, quelle pièce améliorer. C\u2019est le terrain de l\u2019humain.'],
          en: ['Against computers, strong players often aimed for closed positions: locked pawn chains, few open lines.',
            'There, what matters is the plan: which side to attack, which piece to improve. That is human ground.'],
          ar: ['ضد الحواسيب، اللاعبين القويين كانو كايقلبو عادة على بوزيسيونات مسدودة: سلاسل ديال البيادق مبلوكيين، وخطوط محلولة قليلة.',
            'تما، اللي كايهم هو الخطة: شمن جيهة نهاجم، وشمن قطعة نحسن. هادي الأرض ديال الإنسان.'],
        },
        diagram: { fen: 'r1bq1rk1/ppp1npbp/3p1np1/3Pp3/2P1P3/2N2N2/PP2BPPP/R1BQ1RK1 w - - 1 9',
          caption: { fr: 'Un centre bloqué : chacun attaque sur son aile, le plan compte plus que le calcul.', en: 'A locked center: each side attacks on its wing, the plan matters more than calculation.', ar: 'وسط مبلوكي: كل واحد كايهاجم فـ الجنب ديالو، والخطة كاتهم كثر من الحساب.' } },
      },
      {
        title: { fr: 'Ne pas lui offrir de tactique', en: 'Don\u2019t hand it tactics', ar: 'ما تعطيهش التكتيك' },
        body: {
          fr: ['Chaque pièce non défendue est une invitation pour la machine. Garde tes pièces protégées et ton roi à l\u2019abri.',
            'Une attaque risquée qui marche contre un humain est souvent punie tout de suite par l\u2019IA.'],
          en: ['Every undefended piece is an invitation for the machine. Keep your pieces protected and your king safe.',
            'A risky attack that works against a human is often punished at once by the AI.'],
          ar: ['كل قطعة ما محمياش عرضة للماكينة. خلي القطع ديالك محميين والملك ديالك فـ الأمان.',
            'هجوم فيه المخاطرة اللي كاينجح ضد إنسان، عادة الذكاء الاصطناعي كايعاقبو فـ الحين.'],
        },
      },
      {
        title: { fr: 'Le temps est ton allié', en: 'Time is your ally', ar: 'الوقت صاحبك' },
        body: {
          fr: ['Dans Blitzbah, l\u2019IA prend un petit moment pour répondre, mais elle ne panique jamais à la pendule. Toi, si.',
            'Choisis une cadence où tu peux réfléchir. Garde du temps pour les moments décisifs, pas pour les coups évidents.'],
          en: ['In Blitzbah the AI takes a moment to reply, but it never panics on the clock. You might.',
            'Pick a time control where you can think. Save time for decisive moments, not obvious moves.'],
          ar: ['فـ Blitzbah، الذكاء الاصطناعي كاياخد شوية ديال الوقت باش يجاوب، ولكن عمرو ما كايتخلع من الساعة. نتا ممكن.',
            'ختار وقت تقدر تفكر فيه. خلي الوقت للحظات المهمة، ماشي للحركات الواضحة.'],
        },
      },
      {
        title: { fr: 'Apprendre de chaque défaite', en: 'Learn from every loss', ar: 'تعلم من كل خسارة' },
        body: {
          fr: ['En 1996, Kasparov perd la toute première partie contre Deep Blue. Il analyse, change sa façon de jouer, et gagne le match.',
            'Fais pareil : après une défaite, lance l\u2019analyse du coach, trouve le coup qui a tout changé, puis rejoue.'],
          en: ['In 1996, Kasparov lost the very first game against Deep Blue. He analyzed, changed his approach, and won the match.',
            'Do the same: after a loss, run the coach\u2019s analysis, find the move that changed everything, then play again.'],
          ar: ['فـ 1996، كاسپاروڤ خسر الطرح الأولى ضد ديپ بلو. حلل، بدل الطريقة ديالو، وربح الماتش.',
            'دير بحالو: من بعد الخسارة، شغل التحليل ديال الكوتش، لقى الحركة اللي بدلات كولشي، ومن بعد عاود لعب.'],
        },
      },
    ],
    tip: { fr: 'Contre l\u2019IA : sécurité d\u2019abord, plan à long terme ensuite, et jamais de pièce en l\u2019air.', en: 'Against the AI: safety first, long-term plan second, and never a loose piece.', ar: 'ضد الذكاء الاصطناعي: الأمان الأول، الخطة الطويلة من بعد، وعمرك تخلي قطعة بلا حماية.' },
  },
];
