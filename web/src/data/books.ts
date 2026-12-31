// Livres de la Bibliothèque : un par thème de l'appli. Le livre Or est offert,
// les autres se débloquent en battant un niveau de l'IA (Défi des 7 IA).
// Chaque texte existe en français, en anglais et en darija.
import type { ThemeId } from '../store/theme';

export type BookLang = 'fr' | 'en' | 'ar';
type T = Record<BookLang, string>;

export interface Chapter { title: T; body: Record<BookLang, string[]> }
export interface ThemeBook {
  id: string;
  theme: ThemeId;
  icon: string;
  level: number | null;   // niveau de l'IA à battre pour l'ouvrir (null : offert)
  title: T;
  tagline: T;
  chapters: Chapter[];
  tip: T;
}

export const BOOKS: ThemeBook[] = [
  {
    id: 'livre-or', theme: 'or', icon: '♔', level: null,
    title: { fr: 'Les bases pour bien commencer', en: 'The basics to start well', ar: 'الأساسيات باش تبدا مزيان' },
    tagline: { fr: 'Les bons réflexes des premiers coups.', en: 'Good habits for your first moves.', ar: 'العادات المزيانين فـ الحركات الأولى.' },
    chapters: [
      {
        title: { fr: 'Le centre d\u2019abord', en: 'The center first', ar: 'الوسط هو الأول' },
        body: {
          fr: ['Les quatre cases du milieu (e4, d4, e5 et d5) sont les plus importantes. Une pièce au centre contrôle beaucoup plus de cases qu\u2019une pièce au bord.',
            'Commence souvent par avancer le pion du roi ou de la dame de deux cases : tu prends de la place et tu ouvres la route à tes pièces.'],
          en: ['The four middle squares (e4, d4, e5 and d5) matter most. A piece in the center controls many more squares than a piece on the edge.',
            'Often start by moving your king or queen pawn two squares: you gain space and open the way for your pieces.'],
          ar: ['الخانات الربعة ديال الوسط (e4 و d4 و e5 و d5) هوما الأهم. القطعة فـ الوسط كتحكم فـ خانات كثر من القطعة اللي فـ الطرف.',
            'بدا غالبا بالبيدق ديال الملك ولا ديال الوزير جوج خانات: كتاخد البلاصة وكتحل الطريق لقطعك.'],
        },
      },
      {
        title: { fr: 'Sortir ses pièces', en: 'Develop your pieces', ar: 'خرج القطع ديالك' },
        body: {
          fr: ['Fais sortir tes cavaliers et tes fous avant ta dame. Une dame sortie trop tôt se fait chasser et tu perds du temps.',
            'Évite de bouger deux fois la même pièce au début : chaque coup doit faire entrer une nouvelle pièce dans la partie.'],
          en: ['Bring out your knights and bishops before your queen. A queen that comes out too early gets chased and you lose time.',
            'Avoid moving the same piece twice at the start: each move should bring a new piece into the game.'],
          ar: ['خرج العودات والفيلة قبل الوزير. الوزير اللي خرج بكري كيتطارد وكتضيع الوقت.',
            'ماتحركش نفس القطعة جوج مرات فـ البداية: كل حركة خاصها تدخل قطعة جديدة للعب.'],
        },
      },
      {
        title: { fr: 'Roquer tôt', en: 'Castle early', ar: 'دير الروك بكري' },
        body: {
          fr: ['Le roque met ton roi à l\u2019abri et fait entrer ta tour dans la partie. Essaie de roquer dans les dix premiers coups.',
            'Une fois roqué, n\u2019avance pas sans raison les pions devant ton roi : ce sont ses murs.'],
          en: ['Castling puts your king in safety and brings your rook into the game. Try to castle within the first ten moves.',
            'Once castled, don\u2019t push the pawns in front of your king without a reason: they are its walls.'],
          ar: ['الروك كيحمي الملك ديالك وكيدخل الطابية للعب. حاول دير الروك فـ العشر حركات الأولى.',
            'من بعد الروك، ماتقدمش البيادق اللي قدام الملك بلا سبب: هوما الحيوط ديالو.'],
        },
      },
      {
        title: { fr: 'Trois questions avant chaque coup', en: 'Three questions before each move', ar: 'تلاتة ديال الأسئلة قبل كل حركة' },
        body: {
          fr: ['1. Que menace mon adversaire avec son dernier coup ? 2. Mes pièces sont-elles toutes protégées ? 3. Puis-je donner un échec, prendre une pièce ou menacer quelque chose ?',
            'Ces trois questions évitent la plupart des pièces perdues bêtement.'],
          en: ['1. What does my opponent threaten with their last move? 2. Are all my pieces protected? 3. Can I give a check, take a piece or threaten something?',
            'These three questions prevent most pieces lost for nothing.'],
          ar: ['1. شنو كيهدد الخصم بالحركة اللخرة ديالو؟ 2. واش القطع ديالي كلهم محميين؟ 3. واش نقدر ندير إشيك، ناكل قطعة ولا نهدد شي حاجة؟',
            'هاد الأسئلة التلاتة كيحميوك من أغلب القطع اللي كتضيع غير هكا.'],
        },
      },
    ],
    tip: { fr: 'Valeur des pièces : pion 1, cavalier 3, fou 3, tour 5, dame 9.', en: 'Piece values: pawn 1, knight 3, bishop 3, rook 5, queen 9.', ar: 'قيمة القطع: البيدق 1، العود 3، الفيل 3، الطابية 5، الوزير 9.' },
  },
  {
    id: 'livre-rose', theme: 'rose', icon: '♕', level: 1,
    title: { fr: 'Protéger ta dame', en: 'Protect your queen', ar: 'حمي الوزير ديالك' },
    tagline: { fr: 'Ta pièce la plus forte, sans la perdre.', en: 'Your strongest piece, without losing it.', ar: 'أقوى قطعة عندك، بلا ما تضيعها.' },
    chapters: [
      {
        title: { fr: 'Pas trop tôt', en: 'Not too early', ar: 'ماشي بكري' },
        body: {
          fr: ['Si ta dame sort dès les premiers coups, l\u2019adversaire l\u2019attaque avec ses cavaliers et ses fous tout en développant ses pièces. Il gagne du temps, toi tu en perds.',
            'Garde-la en arrière tant que tes pièces légères ne sont pas sorties.'],
          en: ['If your queen comes out in the first moves, your opponent attacks it with knights and bishops while developing. They gain time, you lose it.',
            'Keep her back until your minor pieces are out.'],
          ar: ['إلا خرج الوزير فـ الحركات الأولى، الخصم كيهاجمو بالعودات والفيلة وهو كيخرج القطع ديالو. هو كيربح الوقت ونتا كتضيعو.',
            'خليه اللور حتى يخرجو العودات والفيلة.'],
        },
      },
      {
        title: { fr: 'Les attaques qui la visent', en: 'Attacks that target her', ar: 'الهجومات اللي كتقصدو' },
        body: {
          fr: ['La fourchette de cavalier : un cavalier attaque à la fois ta dame et ton roi. Le clouage : un fou ou une tour attaque ta dame, qui ne peut pas bouger sans laisser ton roi en échec.',
            'Avant de poser ta dame, regarde les cases d\u2019où un cavalier adverse pourrait l\u2019attaquer.'],
          en: ['The knight fork: one knight attacks your queen and your king at once. The pin: a bishop or rook attacks your queen, which can\u2019t move without leaving your king in check.',
            'Before placing your queen, look at the squares from which an enemy knight could attack her.'],
          ar: ['الفورشيت ديال العود: عود واحد كيهاجم الوزير والملك فـ نفس الوقت. الكلواج: فيل ولا طابية كيهاجم الوزير، وهو مايقدرش يتحرك بلا ما يخلي الملك فـ إشيك.',
            'قبل ما تحط الوزير، شوف الخانات اللي يقدر منها عود الخصم يهاجمو.'],
        },
      },
      {
        title: { fr: 'Jamais sur la ligne de ton roi', en: 'Never on your king\u2019s line', ar: 'عمرو فـ نفس الخط مع الملك' },
        body: {
          fr: ['Une dame sur la même colonne, rangée ou diagonale que ton roi est une cible : une tour ou un fou adverse peut la clouer.',
            'Décale-la d\u2019une case ou mets une pièce entre les deux avant que l\u2019adversaire en profite.'],
          en: ['A queen on the same file, rank or diagonal as your king is a target: an enemy rook or bishop can pin her.',
            'Move her one square aside or put a piece between them before your opponent takes advantage.'],
          ar: ['الوزير فـ نفس العمود، الصف ولا القطر مع الملك هو هدف: طابية ولا فيل ديال الخصم يقدر يكلويه.',
            'بعدو بخانة ولا حط قطعة بيناتهم قبل ما يستغلها الخصم.'],
        },
      },
      {
        title: { fr: 'Échanger ou garder ?', en: 'Trade or keep?', ar: 'نبدلو ولا نخليه؟' },
        body: {
          fr: ['Si tu as plus de matériel, échanger les dames simplifie la partie et rapproche la victoire. Si tu attaques le roi adverse, garde ta dame : c\u2019est elle qui fait le plus de dégâts.',
            'Ne donne jamais ta dame contre une pièce plus faible, sauf si tu vois un mat ou un gain sûr.'],
          en: ['If you have more material, trading queens simplifies the game and brings the win closer. If you are attacking the enemy king, keep your queen: she does the most damage.',
            'Never give your queen for a weaker piece, unless you see a mate or a sure gain.'],
          ar: ['إلا كان عندك ماتريال كثر، تبدال الوزراء كيسهل اللعب وكيقرب الربحة. إلا كنتي كتهاجم الملك ديال الخصم، خلي الوزير: هو اللي كيدير أكبر ضرر.',
            'عمرك تعطي الوزير فـ قطعة أضعف منو، إلا إلا شفتي ماط ولا ربحة مضمونة.'],
        },
      },
    ],
    tip: { fr: 'Une dame protégée par un pion est bien plus difficile à attaquer.', en: 'A queen protected by a pawn is much harder to attack.', ar: 'الوزير المحمي ببيدق صعيب بزاف يتهاجم.' },
  },
  {
    id: 'livre-noir', theme: 'noir', icon: '♞', level: 2,
    title: { fr: 'Les pièges tactiques', en: 'Tactical tricks', ar: 'الفخاخ التكتيكية' },
    tagline: { fr: 'Les coups qui gagnent du matériel.', en: 'The moves that win material.', ar: 'الحركات اللي كتربح الماتريال.' },
    chapters: [
      {
        title: { fr: 'La fourchette', en: 'The fork', ar: 'الفورشيت' },
        body: {
          fr: ['Une seule pièce attaque deux pièces adverses en même temps. L\u2019adversaire ne peut en sauver qu\u2019une.',
            'Le cavalier est le roi des fourchettes, mais un simple pion peut aussi attaquer deux pièces d\u2019un coup.'],
          en: ['A single piece attacks two enemy pieces at once. Your opponent can only save one.',
            'The knight is the king of forks, but a simple pawn can also attack two pieces in one move.'],
          ar: ['قطعة وحدة كتهاجم جوج قطع ديال الخصم فـ نفس الوقت. الخصم مايقدر يسلك غير وحدة.',
            'العود هو ملك الفورشيت، ولكن حتى البيدق يقدر يهاجم جوج قطع فـ حركة وحدة.'],
        },
      },
      {
        title: { fr: 'Le clouage', en: 'The pin', ar: 'الكلواج' },
        body: {
          fr: ['Une pièce attaquée ne peut pas bouger, parce qu\u2019une pièce plus précieuse se trouve derrière elle. Si c\u2019est le roi, elle n\u2019a même pas le droit de bouger.',
            'Une pièce clouée ne défend plus rien : attaque-la encore une fois pour la gagner.'],
          en: ['An attacked piece can\u2019t move, because a more valuable piece stands behind it. If it\u2019s the king, it is not even allowed to move.',
            'A pinned piece defends nothing anymore: attack it once more to win it.'],
          ar: ['قطعة مهاجمة ماتقدرش تتحرك، حيت موراها قطعة أغلى منها. إلا كان الملك، ماعندهاش الحق حتى تتحرك.',
            'القطعة المكلوية مابقاتش كتحمي حتى حاجة: هاجمها مرة أخرى باش تربحها.'],
        },
      },
      {
        title: { fr: 'L\u2019enfilade', en: 'The skewer', ar: 'السفود' },
        body: {
          fr: ['C\u2019est le contraire du clouage : tu attaques la pièce la plus précieuse, elle doit bouger, et tu prends celle qui était cachée derrière.',
            'Les tours, les fous et la dame font les meilleures enfilades, surtout contre un roi et une dame alignés.'],
          en: ['It\u2019s the opposite of the pin: you attack the most valuable piece, it has to move, and you take the one hidden behind it.',
            'Rooks, bishops and the queen make the best skewers, especially against a king and queen on one line.'],
          ar: ['هو العكس ديال الكلواج: كتهاجم القطعة الأغلى، خاصها تتحرك، وكتاكل اللي كانت مخبية موراها.',
            'الطابيات، الفيلة والوزير كيديرو أحسن سفود، خصوصا ملي يكون الملك والوزير فـ نفس الخط.'],
        },
      },
      {
        title: { fr: 'L\u2019attaque à la découverte', en: 'The discovered attack', ar: 'الهجوم المكشوف' },
        body: {
          fr: ['Tu bouges une pièce qui en cachait une autre : d\u2019un coup, deux attaques en même temps.',
            'Si la pièce découverte donne échec, c\u2019est un échec à la découverte : l\u2019adversaire doit sauver son roi, et ta pièce qui a bougé prend ce qu\u2019elle veut.'],
          en: ['You move a piece that was hiding another one: in one move, two attacks at once.',
            'If the uncovered piece gives check, it\u2019s a discovered check: your opponent must save their king, and your moved piece takes whatever it wants.'],
          ar: ['كتحرك قطعة كانت مخبية قطعة أخرى: فـ حركة وحدة، جوج هجومات فـ نفس الوقت.',
            'إلا القطعة اللي تكشفات دارت إشيك، هادا إشيك مكشوف: الخصم خاصو يسلك الملك، والقطعة اللي حركتي كتاكل اللي بغات.'],
        },
      },
    ],
    tip: { fr: 'Cherche d\u2019abord les pièces non défendues : ce sont les cibles préférées des tactiques.', en: 'Look first for undefended pieces: they are the favorite targets of tactics.', ar: 'قلب الأول على القطع اللي ماشي محميين: هوما الهدف المفضل ديال التكتيك.' },
  },
  {
    id: 'livre-argent', theme: 'argent', icon: '♖', level: 3,
    title: { fr: 'Gagner les finales', en: 'Winning endgames', ar: 'ربح النهايات' },
    tagline: { fr: 'Transformer un avantage en victoire.', en: 'Turning an advantage into a win.', ar: 'حول الأفضلية لربحة.' },
    chapters: [
      {
        title: { fr: 'Le roi passe à l\u2019attaque', en: 'The king joins the fight', ar: 'الملك كيدخل للهجوم' },
        body: {
          fr: ['Quand les dames ont disparu, le roi ne risque plus grand-chose. Il devient une pièce forte : amène-le vers le centre.',
            'Un roi actif protège ses pions, bloque ceux de l\u2019adversaire et décide souvent de la partie.'],
          en: ['Once the queens are gone, the king is no longer in much danger. It becomes a strong piece: bring it to the center.',
            'An active king protects its pawns, blocks the enemy\u2019s and often decides the game.'],
          ar: ['ملي كيمشيو الوزراء، الملك مابقاش فـ خطر كبير. كيولي قطعة قوية: جيبو للوسط.',
            'الملك النشيط كيحمي البيادق ديالو، كيحبس بيادق الخصم وغالبا هو اللي كيحسم اللعب.'],
        },
      },
      {
        title: { fr: 'Le pion passé', en: 'The passed pawn', ar: 'البيدق الفايت' },
        body: {
          fr: ['Un pion passé n\u2019a plus aucun pion adverse devant lui ni sur les colonnes d\u2019à côté. Pousse-le : il peut devenir une dame.',
            'Règle du carré : trace un carré du pion jusqu\u2019à la case de promotion. Si le roi adverse ne peut pas entrer dans ce carré, il ne rattrapera jamais le pion.'],
          en: ['A passed pawn has no enemy pawn in front of it or on the next files. Push it: it can become a queen.',
            'Rule of the square: draw a square from the pawn to its promotion square. If the enemy king can\u2019t step into that square, it will never catch the pawn.'],
          ar: ['البيدق الفايت ماعندو حتى بيدق ديال الخصم قدامو ولا فـ الأعمدة اللي حداه. قدمو: يقدر يولي وزير.',
            'قاعدة المربع: رسم مربع من البيدق حتى لخانة الترقية. إلا ملك الخصم مايقدرش يدخل لهاد المربع، عمرو يلحق البيدق.'],
        },
      },
      {
        title: { fr: 'Mat avec le roi et la tour', en: 'Mate with king and rook', ar: 'الماط بالملك والطابية' },
        body: {
          fr: ['Avec ta tour, coupe le roi adverse sur une rangée ou une colonne. Rapproche ton roi pour aider, puis pousse le roi adverse vers le bord, une rangée à la fois.',
            'Quand il est sur le bord, face à ton roi, la tour donne le mat sur toute la rangée.'],
          en: ['With your rook, cut the enemy king off on a rank or file. Bring your king closer to help, then push the enemy king to the edge, one rank at a time.',
            'When it is on the edge, facing your king, the rook gives mate along the whole rank.'],
          ar: ['بالطابية، قطع على ملك الخصم صف ولا عمود. قرب الملك ديالك باش يعاون، ومن بعد دفع ملك الخصم للطرف، صف بصف.',
            'ملي يكون فـ الطرف، مقابل الملك ديالك، الطابية كتدير الماط على الصف كامل.'],
        },
      },
      {
        title: { fr: 'Attention au pat', en: 'Beware of stalemate', ar: 'رد البال من البات' },
        body: {
          fr: ['Si l\u2019adversaire n\u2019a plus aucun coup légal et que son roi n\u2019est pas en échec, c\u2019est pat : la partie est nulle, même avec une dame de plus.',
            'Quand tu gagnes, vérifie toujours qu\u2019il reste au moins un coup à son roi avant le mat.'],
          en: ['If your opponent has no legal move left and their king is not in check, it\u2019s stalemate: the game is a draw, even with an extra queen.',
            'When you are winning, always check that their king still has a move before the mate.'],
          ar: ['إلا الخصم مابقات عندو حتى حركة قانونية والملك ديالو ماشي فـ إشيك، هادا بات: اللعب تعادل، واخا عندك وزير زايد.',
            'ملي تكون رابح، ديما تأكد باللي الملك ديالو باقي عندو حركة قبل الماط.'],
        },
      },
    ],
    tip: { fr: 'En finale, compte les coups : qui arrivera le premier à la promotion ?', en: 'In the endgame, count the moves: who will reach promotion first?', ar: 'فـ النهاية، حسب الحركات: شكون غادي يوصل الأول للترقية؟' },
  },
  {
    id: 'livre-bleu', theme: 'bleu', icon: '♚', level: 4,
    title: { fr: 'Battre l\u2019IA', en: 'Beating the AI', ar: 'كيفاش تغلب الذكاء الاصطناعي' },
    tagline: { fr: 'Les secrets pour gagner contre la machine.', en: 'Secrets to win against the machine.', ar: 'الأسرار باش تربح ضد الماكينة.' },
    chapters: [
      {
        title: { fr: 'Reste calme au début', en: 'Stay calm at the start', ar: 'بقا هادي فـ البداية' },
        body: {
          fr: ['L\u2019IA calcule les coups tactiques très vite. Évite les attaques folles dès l\u2019ouverture : tu joues sur son terrain.',
            'Sors tes pièces, roque et garde une position solide. Plus la partie est calme, moins l\u2019IA trouve de coups brillants.'],
          en: ['The AI calculates tactical moves very fast. Avoid wild attacks from the opening: you would be playing on its ground.',
            'Develop, castle and keep a solid position. The calmer the game, the fewer brilliant moves the AI finds.'],
          ar: ['الذكاء الاصطناعي كيحسب الحركات التكتيكية بسرعة كبيرة. تجنب الهجومات المجنونة من البداية: غادي تلعب فـ الملعب ديالو.',
            'خرج القطع، دير الروك وخلي البوزيسيون صلبة. كلما كان اللعب هادي، كلما لقا الذكاء الاصطناعي حركات قليلة زوينة.'],
        },
      },
      {
        title: { fr: 'Ne donne rien', en: 'Give nothing away', ar: 'ماتعطي والو' },
        body: {
          fr: ['L\u2019IA ne rate jamais une pièce laissée sans défense. Avant chaque coup, vérifie toutes les prises et tous les échecs possibles pour elle.',
            'Une seule pièce perdue suffit souvent pour qu\u2019elle gagne : la prudence vaut mieux qu\u2019un beau coup risqué.'],
          en: ['The AI never misses a piece left undefended. Before each move, check every capture and every check it could play.',
            'One lost piece is often enough for it to win: caution is worth more than a risky beautiful move.'],
          ar: ['الذكاء الاصطناعي عمرو يفلت قطعة خليتيها بلا حماية. قبل كل حركة، شوف كاع الماكلات والإشيكات اللي يقدر يدير.',
            'قطعة وحدة ضايعة غالبا كتكفي باش يربح: الحذر حسن من حركة زوينة فيها المخاطرة.'],
        },
      },
      {
        title: { fr: 'Pense à long terme', en: 'Think long term', ar: 'فكر على المدى البعيد' },
        body: {
          fr: ['Aux premiers niveaux, l\u2019IA voit bien les coups proches mais moins les plans lointains. Fais des plans : améliore ta plus mauvaise pièce, vise une case faible, avance tes pions là où tu es plus nombreux.',
            'Un petit avantage qui grandit coup après coup finit par faire craquer la machine.'],
          en: ['At the first levels, the AI sees close moves well but long plans less. Make plans: improve your worst piece, aim at a weak square, push your pawns where you have more of them.',
            'A small advantage that grows move after move ends up breaking the machine.'],
          ar: ['فـ المستويات الأولى، الذكاء الاصطناعي كيشوف مزيان الحركات القريبة ولكن قل الخطط البعيدة. دير خطط: حسن أضعف قطعة عندك، قصد خانة ضعيفة، قدم البيادق فين عندك كثر.',
            'أفضلية صغيرة كتكبر حركة بحركة، فـ اللخر كتهرس الماكينة.'],
        },
      },
      {
        title: { fr: 'Vise la finale et apprends', en: 'Aim for the endgame and learn', ar: 'قصد النهاية وتعلم' },
        body: {
          fr: ['Dès que tu as du matériel en plus, échange les pièces : une finale avec un avantage est la façon la plus sûre de battre l\u2019IA. Garde aussi un œil sur ta pendule.',
            'Après chaque défaite, ouvre l\u2019analyse du coach : elle montre le coup qui a tout changé. C\u2019est comme ça qu\u2019on monte de niveau.'],
          en: ['As soon as you have extra material, trade pieces: an endgame with an advantage is the safest way to beat the AI. Keep an eye on your clock too.',
            'After each loss, open the coach\u2019s analysis: it shows the move that changed everything. That\u2019s how you level up.'],
          ar: ['غير يكون عندك ماتريال زايد، بدل القطع: نهاية فيها أفضلية هي الطريقة الأضمن باش تغلب الذكاء الاصطناعي. ورد البال حتى من الوقت ديالك.',
            'من بعد كل خسارة، حل التحليل ديال الكوتش: كيوريك الحركة اللي بدلات كلشي. هكا كتطلع فـ المستوى.'],
        },
      },
    ],
    tip: { fr: 'Commence par battre chaque niveau sans aide : c\u2019est aussi comme ça que tu ouvres les autres livres.', en: 'Start by beating each level without help: that\u2019s also how you open the other books.', ar: 'بدا بغلب كل مستوى بلا مساعدة: هكا حتى كتحل الكتب الأخرى.' },
  },
];
