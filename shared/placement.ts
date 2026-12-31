// Test de niveau (placement) : 10 positions, de plus en plus dures quand on trouve, plus faciles quand on se trompe.
// Le même fichier sert à la page (choix des questions) et au serveur, qui recorrige les coups et fixe l'Elo de départ.
// Chaque position a été vérifiée avec Stockfish : un seul bon coup (ou deux, quand les deux gagnent pareil).
// Les classements des questions sont des estimations (niveau Elo d'un joueur qui trouve une fois sur deux).

export type PlacementTheme = 'piece' | 'mate1' | 'mate2' | 'mate3' | 'fork' | 'pin' | 'skewer' | 'discovered'
  | 'backrank' | 'smothered' | 'quiet' | 'trap' | 'promotion' | 'breakthrough' | 'study';
export type PlacementCategory = 'tactique' | 'mat' | 'ouverture' | 'finale';
type Text = { fr: string; en: string; ar: string };
export interface PlacementQuestion {
  id: string; rating: number; theme: PlacementTheme; fen: string; side: 'w' | 'b'; check: boolean;
  mate: number | null;            // « mat en N » affiché, sinon « trouve le meilleur coup »
  solution: string[];             // coups acceptés (UCI)
  san: string;                    // le bon coup, en notation
  legal: string[];                // coups légaux de la position (la page n'a pas besoin du moteur)
  explain: Text;                  // ce que le coach dit après la réponse
}

export const PLACEMENT_QUESTIONS: PlacementQuestion[] = [
  { id: "q01", rating: 400, theme: "piece", fen: "rnb1kbnr/pppp1ppp/8/4p3/4P2q/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3", side: "w", check: false, mate: null,
    solution: ["f3h4"], san: "Nxh4",
    legal: ["a2a3", "a2a4", "b1a3", "b1c3", "b2b3", "b2b4", "c2c3", "c2c4", "d1e2", "d2d3", "d2d4", "e1e2", "f1a6", "f1b5", "f1c4", "f1d3", "f1e2", "f3d4", "f3e5", "f3g1", "f3g5", "f3h4", "g2g3", "g2g4", "h1g1", "h2h3"],
    explain: { fr: "La dame noire est venue en h4 sans protection : le cavalier la prend.", en: "Black's queen came to h4 without protection: the knight takes it.", ar: "الوزير الكحل جا لـ h4 بلا حماية: العود كياكلو." } },
  { id: "q02", rating: 400, theme: "mate1", fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4", side: "w", check: false, mate: 1,
    solution: ["h5f7"], san: "Qxf7#",
    legal: ["a2a3", "a2a4", "b1a3", "b1c3", "b2b3", "b2b4", "c2c3", "c4a6", "c4b3", "c4b5", "c4d3", "c4d5", "c4e2", "c4e6", "c4f1", "c4f7", "d2d3", "d2d4", "e1d1", "e1e2", "e1f1", "f2f3", "f2f4", "g1e2", "g1f3", "g1h3", "g2g3", "g2g4", "h2h3", "h2h4", "h5d1", "h5e2", "h5e5", "h5f3", "h5f5", "h5f7", "h5g4", "h5g5", "h5g6", "h5h3", "h5h4", "h5h6", "h5h7"],
    explain: { fr: "Le coup du berger : f7 n'est défendu que par le roi, et le fou protège la dame.", en: "Scholar's mate: f7 is defended only by the king, and the bishop protects the queen.", ar: "ماط الراعي: f7 محمية غير بالملك، والفيل كيحمي الوزير." } },
  { id: "q03", rating: 400, theme: "piece", fen: "6k1/5ppp/8/3R4/8/2n5/5PPP/6K1 b - - 0 1", side: "b", check: false, mate: null,
    solution: ["c3d5"], san: "Nxd5",
    legal: ["c3a2", "c3a4", "c3b1", "c3b5", "c3d1", "c3d5", "c3e2", "c3e4", "f7f5", "f7f6", "g7g5", "g7g6", "g8f8", "g8h8", "h7h5", "h7h6"],
    explain: { fr: "La tour blanche en d5 n'est pas protégée : le cavalier la prend.", en: "The white rook on d5 is not protected: the knight takes it.", ar: "الطابية البيضا ف d5 ما محميةش: العود كياكلها." } },
  { id: "q04", rating: 400, theme: "piece", fen: "rnb1kbnr/ppp1pppp/8/3q4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3", side: "w", check: false, mate: null,
    solution: ["e4d5"], san: "exd5",
    legal: ["a2a3", "a2a4", "b1a3", "b1c3", "b2b3", "b2b4", "c2c3", "c2c4", "d1e2", "d1f3", "d1g4", "d1h5", "d2d3", "d2d4", "e1e2", "e4d5", "e4e5", "f1a6", "f1b5", "f1c4", "f1d3", "f1e2", "f2f3", "f2f4", "g1e2", "g1f3", "g1h3", "g2g3", "g2g4", "h2h3", "h2h4"],
    explain: { fr: "La dame noire en d5 est attaquée par le pion e4 : on la prend gratuitement.", en: "Black's queen on d5 is attacked by the e4 pawn: take it for free.", ar: "الوزير الكحل ف d5 كيهاجمو البيدق ديال e4: كولو فابور." } },
  { id: "q05", rating: 600, theme: "backrank", fen: "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1", side: "w", check: false, mate: 1,
    solution: ["a1a8"], san: "Ra8#",
    legal: ["a1a2", "a1a3", "a1a4", "a1a5", "a1a6", "a1a7", "a1a8", "a1b1", "a1c1", "a1d1", "a1e1", "a1f1", "f2f3", "f2f4", "g1f1", "g1h1", "g2g3", "g2g4", "h2h3", "h2h4"],
    explain: { fr: "Mat du couloir : le roi noir est enfermé derrière ses propres pions.", en: "Back-rank mate: the black king is locked in behind its own pawns.", ar: "ماط الممر: الملك الكحل محبوس مور البيادق ديالو." } },
  { id: "q06", rating: 600, theme: "fork", fen: "q3k3/8/8/3N4/8/8/PP6/4K3 w - - 0 1", side: "w", check: false, mate: null,
    solution: ["d5c7"], san: "Nc7+",
    legal: ["a2a3", "a2a4", "b2b3", "b2b4", "d5b4", "d5b6", "d5c3", "d5c7", "d5e3", "d5e7", "d5f4", "d5f6", "e1d1", "e1d2", "e1e2", "e1f1", "e1f2"],
    explain: { fr: "Fourchette : le cavalier fait échec au roi et attaque la dame en même temps.", en: "Fork: the knight checks the king and attacks the queen at the same time.", ar: "فورشيط: العود كيدير إشيك للملك وكيهاجم الوزير ف نفس الوقت." } },
  { id: "q07", rating: 600, theme: "mate1", fen: "6k1/5ppp/8/8/8/5q1p/5P1P/4R1K1 b - - 0 1", side: "b", check: false, mate: 1,
    solution: ["f3g2"], san: "Qg2#",
    legal: ["f3a3", "f3a8", "f3b3", "f3b7", "f3c3", "f3c6", "f3d1", "f3d3", "f3d5", "f3e2", "f3e3", "f3e4", "f3f2", "f3f4", "f3f5", "f3f6", "f3g2", "f3g3", "f3g4", "f3h1", "f3h5", "f7f5", "f7f6", "g7g5", "g7g6", "g8f8", "g8h8", "h7h5", "h7h6"],
    explain: { fr: "La dame va en g2, protégée par le pion h3 : le roi blanc n'a plus aucune case.", en: "The queen goes to g2, protected by the h3 pawn: the white king has no square left.", ar: "الوزير كيمشي لـ g2، محمي بالبيدق ديال h3: الملك الأبيض ما بقا عندو فين يمشي." } },
  { id: "q08", rating: 600, theme: "mate1", fen: "7k/8/6K1/8/8/8/8/1Q6 w - - 0 1", side: "w", check: false, mate: 1,
    solution: ["b1b8"], san: "Qb8#",
    legal: ["b1a1", "b1a2", "b1b2", "b1b3", "b1b4", "b1b5", "b1b6", "b1b7", "b1b8", "b1c1", "b1c2", "b1d1", "b1d3", "b1e1", "b1e4", "b1f1", "b1f5", "b1g1", "b1h1", "g6f5", "g6f6", "g6f7", "g6g5", "g6h5", "g6h6"],
    explain: { fr: "La dame tient toute la 8e rangée, et le roi blanc garde g7 et h7.", en: "The queen holds the whole 8th rank, and the white king guards g7 and h7.", ar: "الوزير كيشد الصف 8 كامل، والملك الأبيض كيحرس g7 و h7." } },
  { id: "q26", rating: 700, theme: "backrank", fen: "6k1/5ppp/8/8/8/8/1Q3PPP/1R4K1 w - - 0 1", side: "w", check: false, mate: 1,
    solution: ["b2b8"], san: "Qb8#",
    legal: ["b1a1", "b1c1", "b1d1", "b1e1", "b1f1", "b2a1", "b2a2", "b2a3", "b2b3", "b2b4", "b2b5", "b2b6", "b2b7", "b2b8", "b2c1", "b2c2", "b2c3", "b2d2", "b2d4", "b2e2", "b2e5", "b2f6", "b2g7", "f2f3", "f2f4", "g1f1", "g1h1", "g2g3", "g2g4", "h2h3", "h2h4"],
    explain: { fr: "La tour b1 protège la dame : mat du couloir.", en: "The rook on b1 protects the queen: back-rank mate.", ar: "الطابية ف b1 كتحمي الوزير: ماط الممر." } },
  { id: "q09", rating: 800, theme: "pin", fen: "6k1/6pp/8/3q4/8/1P6/5PPP/5BK1 w - - 0 1", side: "w", check: false, mate: null,
    solution: ["f1c4"], san: "Bc4",
    legal: ["b3b4", "f1a6", "f1b5", "f1c4", "f1d3", "f1e2", "f2f3", "f2f4", "g1h1", "g2g3", "g2g4", "h2h3", "h2h4"],
    explain: { fr: "Clouage : la dame noire ne peut pas quitter la diagonale de son roi. Si elle prend le fou, le pion b3 reprend.", en: "Pin: Black's queen can't leave its king's diagonal. If it takes the bishop, the b3 pawn takes back.", ar: "تسمير: الوزير الكحل ما يقدرش يخرج من الخط ديال الملك ديالو. إلا كلا الفيل، البيدق ديال b3 كيرد." } },
  { id: "q10", rating: 800, theme: "fork", fen: "r3kb1r/pp3ppp/2p1pn2/1N6/3P4/8/PPP2PPP/R1B1K2R w KQkq - 0 1", side: "w", check: false, mate: null,
    solution: ["b5c7"], san: "Nc7+",
    legal: ["a1b1", "a2a3", "a2a4", "b2b3", "b2b4", "b5a3", "b5a7", "b5c3", "b5c7", "b5d6", "c1d2", "c1e3", "c1f4", "c1g5", "c1h6", "c2c3", "c2c4", "d4d5", "e1d1", "e1d2", "e1e2", "e1f1", "e1g1", "f2f3", "f2f4", "g2g3", "g2g4", "h1f1", "h1g1", "h2h3", "h2h4"],
    explain: { fr: "Fourchette du cavalier : échec au roi et attaque sur la tour a8.", en: "Knight fork: check to the king and an attack on the a8 rook.", ar: "فورشيط ديال العود: إشيك للملك وهجوم على الطابية ف a8." } },
  { id: "q11", rating: 800, theme: "smothered", fen: "6rk/6pp/7N/8/8/8/8/6K1 w - - 0 1", side: "w", check: false, mate: 1,
    solution: ["h6f7"], san: "Nf7#",
    legal: ["g1f1", "g1f2", "g1g2", "g1h1", "g1h2", "h6f5", "h6f7", "h6g4", "h6g8"],
    explain: { fr: "Mat à l'étouffée : le roi noir est bloqué par ses propres pièces.", en: "Smothered mate: the black king is boxed in by its own pieces.", ar: "الماط بالخنقة: الملك الكحل محبوس بالقطع ديالو." } },
  { id: "q12", rating: 800, theme: "skewer", fen: "8/8/3k3q/8/8/8/8/R3K3 w - - 0 1", side: "w", check: false, mate: null,
    solution: ["a1a6"], san: "Ra6+",
    legal: ["a1a2", "a1a3", "a1a4", "a1a5", "a1a6", "a1a7", "a1a8", "a1b1", "a1c1", "a1d1", "e1d1", "e1e2", "e1f1", "e1f2"],
    explain: { fr: "Enfilade : la tour fait échec, le roi doit bouger et la dame derrière lui tombe.", en: "Skewer: the rook gives check, the king must move, and the queen behind it falls.", ar: "الخيط: الطابية كتدير إشيك، الملك خاصو يتحرك، والوزير اللي موراه كيطيح." } },
  { id: "q18", rating: 900, theme: "fork", fen: "r5k1/6pp/8/8/8/8/5PPP/3Q2K1 w - - 0 1", side: "w", check: false, mate: null,
    solution: ["d1d5"], san: "Qd5+",
    legal: ["d1a1", "d1a4", "d1b1", "d1b3", "d1c1", "d1c2", "d1d2", "d1d3", "d1d4", "d1d5", "d1d6", "d1d7", "d1d8", "d1e1", "d1e2", "d1f1", "d1f3", "d1g4", "d1h5", "f2f3", "f2f4", "g1f1", "g1h1", "g2g3", "g2g4", "h2h3", "h2h4"],
    explain: { fr: "Double attaque : la dame fait échec au roi et vise la tour a8 sur l'autre diagonale.", en: "Double attack: the queen checks the king and hits the a8 rook on the other diagonal.", ar: "هجوم مزدوج: الوزير كيدير إشيك للملك وكيهاجم الطابية ف a8 ف الخط الآخر." } },
  { id: "q13", rating: 1000, theme: "discovered", fen: "3k3q/8/4P3/8/3N4/8/1B6/4K3 w - - 0 1", side: "w", check: false, mate: null,
    solution: ["d4c6"], san: "Nc6+",
    legal: ["b2a1", "b2a3", "b2c1", "b2c3", "d4b3", "d4b5", "d4c2", "d4c6", "d4e2", "d4f3", "d4f5", "e1d1", "e1d2", "e1e2", "e1f1", "e1f2", "e6e7"],
    explain: { fr: "Attaque à la découverte : le cavalier fait échec et libère le fou, qui attaque la dame en h8.", en: "Discovered attack: the knight gives check and opens the bishop's line to the queen on h8.", ar: "هجوم مكشوف: العود كيدير إشيك وكيحل الطريق للفيل باش يهاجم الوزير ف h8." } },
  { id: "q14", rating: 1000, theme: "mate2", fen: "2r3k1/5ppp/8/8/8/8/3R1PPP/3R2K1 w - - 0 1", side: "w", check: false, mate: 2,
    solution: ["d2d8"], san: "Rd8+",
    legal: ["d1a1", "d1b1", "d1c1", "d1e1", "d1f1", "d2a2", "d2b2", "d2c2", "d2d3", "d2d4", "d2d5", "d2d6", "d2d7", "d2d8", "d2e2", "f2f3", "f2f4", "g1f1", "g1h1", "g2g3", "g2g4", "h2h3", "h2h4"],
    explain: { fr: "Deux tours sur la même colonne : la première se sacrifie, la seconde fait mat.", en: "Two rooks on the same file: the first is sacrificed, the second mates.", ar: "جوج طوابي ف نفس العمود: اللولة كتضحي، والثانية كتدير الماط." } },
  { id: "q34", rating: 1100, theme: "backrank", fen: "4r1k1/3q1ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1", side: "w", check: false, mate: 2,
    solution: ["e2e8"], san: "Qxe8+",
    legal: ["e1a1", "e1b1", "e1c1", "e1d1", "e1f1", "e2a2", "e2a6", "e2b2", "e2b5", "e2c2", "e2c4", "e2d1", "e2d2", "e2d3", "e2e3", "e2e4", "e2e5", "e2e6", "e2e7", "e2e8", "e2f1", "e2f3", "e2g4", "e2h5", "f2f3", "f2f4", "g1f1", "g1h1", "g2g3", "g2g4", "h2h3", "h2h4"],
    explain: { fr: "La dame se sacrifie en e8 : après Qxe8, la tour reprend avec un mat du couloir.", en: "The queen sacrifices itself on e8: after Qxe8, the rook takes back with back-rank mate.", ar: "الوزير كيضحي ف e8: من بعد Qxe8، الطابية كترد بماط الممر." } },
  { id: "q15", rating: 1200, theme: "smothered", fen: "5r1k/6pp/7N/3Q4/8/8/8/6K1 w - - 0 1", side: "w", check: false, mate: 2,
    solution: ["d5g8"], san: "Qg8+",
    legal: ["d5a2", "d5a5", "d5a8", "d5b3", "d5b5", "d5b7", "d5c4", "d5c5", "d5c6", "d5d1", "d5d2", "d5d3", "d5d4", "d5d6", "d5d7", "d5d8", "d5e4", "d5e5", "d5e6", "d5f3", "d5f5", "d5f7", "d5g2", "d5g5", "d5g8", "d5h1", "d5h5", "g1g2", "g1h1", "g1h2", "h6f5", "h6f7", "h6g4", "h6g8"],
    explain: { fr: "Sacrifice de dame : la tour doit la prendre, puis Nf7 fait mat à l'étouffée.", en: "Queen sacrifice: the rook has to take it, then Nf7 is smothered mate.", ar: "تضحية بالوزير: الطابية خاصها تاكلو، ومن بعد Nf7 ماط بالخنقة." } },
  { id: "q28", rating: 1200, theme: "discovered", fen: "3qnrk1/5ppp/8/8/8/3B4/5PPP/3Q2K1 w - - 0 1", side: "w", check: false, mate: null,
    solution: ["d3h7"], san: "Bxh7+",
    legal: ["d1a1", "d1a4", "d1b1", "d1b3", "d1c1", "d1c2", "d1d2", "d1e1", "d1e2", "d1f1", "d1f3", "d1g4", "d1h5", "d3a6", "d3b1", "d3b5", "d3c2", "d3c4", "d3e2", "d3e4", "d3f1", "d3f5", "d3g6", "d3h7", "f2f3", "f2f4", "g1f1", "g1h1", "g2g3", "g2g4", "h2h3", "h2h4"],
    explain: { fr: "Le fou fait échec et découvre la dame d1 sur la dame noire : après Kxh7, Qxd8.", en: "The bishop gives check and uncovers the d1 queen against Black's queen: after Kxh7, Qxd8.", ar: "الفيل كيدير إشيك وكيكشف الوزير ديال d1 على الوزير الكحل: من بعد Kxh7، Qxd8." } },
  { id: "q35", rating: 1300, theme: "trap", fen: "r1bqkb1r/pppp1pp1/2n5/1B2p3/4P1p1/8/PPPP1PP1/RNBQNRK1 b kq - 1 7", side: "b", check: false, mate: null,
    solution: ["d8h4"], san: "Qh4",
    legal: ["a7a5", "a7a6", "a8b8", "b7b6", "c6a5", "c6b4", "c6b8", "c6d4", "c6e7", "d7d5", "d7d6", "d8e7", "d8f6", "d8g5", "d8h4", "e8e7", "f7f5", "f7f6", "f8a3", "f8b4", "f8c5", "f8d6", "f8e7", "g4g3", "g7g5", "g7g6", "h8g8", "h8h1", "h8h2", "h8h3", "h8h4", "h8h5", "h8h6", "h8h7"],
    explain: { fr: "Piège de la canne à pêche : la colonne h est ouverte et Qh4 menace Qh1 mat.", en: "Fishing-pole trap: the h-file is open and Qh4 threatens Qh1 mate.", ar: "فخ القصبة: العمود h محلول و Qh4 كيهدد بـ Qh1 ماط." } },
  { id: "q19", rating: 1400, theme: "mate2", fen: "2kr4/pp1n1ppp/2n5/3Q4/5B2/3B4/PPP2PPP/6K1 w - - 0 1", side: "w", check: false, mate: 2,
    solution: ["d5c6"], san: "Qxc6+",
    legal: ["a2a3", "a2a4", "b2b3", "b2b4", "c2c3", "c2c4", "d3a6", "d3b5", "d3c4", "d3e2", "d3e4", "d3f1", "d3f5", "d3g6", "d3h7", "d5a5", "d5b3", "d5b5", "d5c4", "d5c5", "d5c6", "d5d4", "d5d6", "d5d7", "d5e4", "d5e5", "d5e6", "d5f3", "d5f5", "d5f7", "d5g5", "d5h5", "f2f3", "f4b8", "f4c1", "f4c7", "f4d2", "f4d6", "f4e3", "f4e5", "f4g3", "f4g5", "f4h6", "g1f1", "g1h1", "g2g3", "g2g4", "h2h3", "h2h4"],
    explain: { fr: "Mat de Boden : après bxc6, Ba6 fait mat avec les deux fous qui se croisent.", en: "Boden's mate: after bxc6, Ba6 mates with the two crossing bishops.", ar: "ماط بودن: من بعد bxc6، Ba6 كتدير الماط بجوج فيلة متقاطعين." } },
  { id: "q25", rating: 1500, theme: "mate3", fen: "5rk1/5ppp/8/3N4/7Q/4R3/5PPP/6K1 w - - 0 1", side: "w", check: false, mate: 3,
    solution: ["d5e7", "d5f6"], san: "Ne7+",
    legal: ["d5b4", "d5b6", "d5c3", "d5c7", "d5e7", "d5f4", "d5f6", "e3a3", "e3b3", "e3c3", "e3d3", "e3e1", "e3e2", "e3e4", "e3e5", "e3e6", "e3e7", "e3e8", "e3f3", "e3g3", "e3h3", "f2f3", "f2f4", "g1f1", "g1h1", "g2g3", "g2g4", "h2h3", "h4a4", "h4b4", "h4c4", "h4d4", "h4d8", "h4e4", "h4e7", "h4f4", "h4f6", "h4g3", "h4g4", "h4g5", "h4h3", "h4h5", "h4h6", "h4h7"],
    explain: { fr: "Un échec du cavalier (Ne7+ ou Nf6+) ouvre le roi noir : la dame et la tour font mat en 3.", en: "A knight check (Ne7+ or Nf6+) breaks open the black king: queen and rook mate in 3.", ar: "إشيك بالعود (Ne7+ ولا Nf6+) كيحل الملك الكحل: الوزير والطابية كيديرو الماط ف 3." } },
  { id: "q32", rating: 1500, theme: "trap", fen: "r1bqkb1r/pppn1ppp/5n2/3N2B1/3P4/8/PP2PPPP/R2QKBNR b KQkq - 0 6", side: "b", check: false, mate: null,
    solution: ["f6d5"], san: "Nxd5",
    legal: ["a7a5", "a7a6", "a8b8", "b7b5", "b7b6", "c7c5", "c7c6", "d7b6", "d7b8", "d7c5", "d7e5", "d8e7", "f6d5", "f6e4", "f6g4", "f6g8", "f6h5", "f8a3", "f8b4", "f8c5", "f8d6", "f8e7", "g7g6", "h7h5", "h7h6", "h8g8"],
    explain: { fr: "Piège de l'éléphant : si Bxd8, alors Bb4+ et les Noirs gagnent une pièce.", en: "Elephant trap: if Bxd8, then Bb4+ and Black wins a piece.", ar: "فخ الفيل: إلا Bxd8، Bb4+ والكحل كيربح قطعة." } },
  { id: "q29", rating: 1600, theme: "quiet", fen: "r4rk1/5p1p/5Bp1/8/8/7P/3Q1PP1/6K1 w - - 0 1", side: "w", check: false, mate: null,
    solution: ["d2h6"], san: "Qh6",
    legal: ["d2a2", "d2a5", "d2b2", "d2b4", "d2c1", "d2c2", "d2c3", "d2d1", "d2d3", "d2d4", "d2d5", "d2d6", "d2d7", "d2d8", "d2e1", "d2e2", "d2e3", "d2f4", "d2g5", "d2h6", "f2f3", "f2f4", "f6a1", "f6b2", "f6c3", "f6d4", "f6d8", "f6e5", "f6e7", "f6g5", "f6g7", "f6h4", "f6h8", "g1f1", "g1h1", "g1h2", "g2g3", "g2g4", "h3h4"],
    explain: { fr: "Coup tranquille : la menace Qg7 mat ne peut plus être parée.", en: "Quiet move: the threat of Qg7 mate can no longer be stopped.", ar: "حركة هادية: التهديد ديال Qg7 ماط ما بقاش ممكن يتوقف." } },
  { id: "q36", rating: 1700, theme: "trap", fen: "r1b1kb1r/ppqp1ppp/2n1p3/8/2B1P1n1/2N2N1P/PP2QPP1/R1B2RK1 b kq - 0 9", side: "b", check: false, mate: null,
    solution: ["c6d4"], san: "Nd4",
    legal: ["a7a5", "a7a6", "a8b8", "b7b5", "b7b6", "c6a5", "c6b4", "c6b8", "c6d4", "c6d8", "c6e5", "c6e7", "c7a5", "c7b6", "c7b8", "c7d6", "c7d8", "c7e5", "c7f4", "c7g3", "c7h2", "d7d5", "d7d6", "e6e5", "e8d8", "e8e7", "f7f5", "f7f6", "f8a3", "f8b4", "f8c5", "f8d6", "f8e7", "g4e3", "g4e5", "g4f2", "g4f6", "g4h2", "g4h6", "g7g5", "g7g6", "h7h5", "h7h6", "h8g8"],
    explain: { fr: "Piège sibérien : Nd4 attaque la dame et menace Qh2 mat. Les Blancs ne peuvent pas tout parer.", en: "Siberian trap: Nd4 attacks the queen and threatens Qh2 mate. White can't stop both.", ar: "الفخ السيبيري: Nd4 كيهاجم الوزير وكيهدد بـ Qh2 ماط. الأبيض ما يقدرش يوقف جوج." } },
  { id: "q22", rating: 1800, theme: "smothered", fen: "3r3k/6pp/8/4N3/2Q5/8/5PPP/6K1 w - - 0 1", side: "w", check: false, mate: null,
    solution: ["e5f7"], san: "Nf7+",
    legal: ["c4a2", "c4a4", "c4a6", "c4b3", "c4b4", "c4b5", "c4c1", "c4c2", "c4c3", "c4c5", "c4c6", "c4c7", "c4c8", "c4d3", "c4d4", "c4d5", "c4e2", "c4e4", "c4e6", "c4f1", "c4f4", "c4f7", "c4g4", "c4g8", "c4h4", "e5c6", "e5d3", "e5d7", "e5f3", "e5f7", "e5g4", "e5g6", "f2f3", "f2f4", "g1f1", "g1h1", "g2g3", "g2g4", "h2h3", "h2h4"],
    explain: { fr: "Le mat étouffé de Philidor : Nf7+, Nh6 double échec, Qg8+ puis Nf7 mat.", en: "Philidor's smothered mate: Nf7+, Nh6 double check, Qg8+ and then Nf7 mate.", ar: "ماط فيليدور بالخنقة: Nf7+، Nh6 إشيك مزدوج، Qg8+ ومن بعد Nf7 ماط." } },
  { id: "q30", rating: 1800, theme: "promotion", fen: "8/5P1k/4q3/8/P7/8/7K/8 w - - 0 1", side: "w", check: false, mate: null,
    solution: ["f7f8n"], san: "f8=N+",
    legal: ["a4a5", "f7f8b", "f7f8n", "f7f8q", "f7f8r", "h2g1", "h2g2", "h2g3", "h2h1"],
    explain: { fr: "Sous-promotion : le nouveau cavalier fait échec et prend la dame. Avec une dame, les Noirs feraient échec perpétuel.", en: "Underpromotion: the new knight gives check and wins the queen. With a queen, Black would give perpetual check.", ar: "ترقية لعود: العود الجديد كيدير إشيك وكياكل الوزير. بالوزير، الكحل كان غادي يدير إشيك ديما." } },
  { id: "q37", rating: 1900, theme: "breakthrough", fen: "6k1/ppp5/8/PPP5/8/8/8/7K w - - 0 1", side: "w", check: false, mate: null,
    solution: ["b5b6"], san: "b6",
    legal: ["a5a6", "b5b6", "c5c6", "h1g1", "h1g2", "h1h2"],
    explain: { fr: "Percée : b6 ! puis c6 ou a6, et un pion blanc va à dame.", en: "Breakthrough: b6! then c6 or a6, and a white pawn queens.", ar: "الاختراق: b6! ومن بعد c6 ولا a6، وبيدق أبيض كيولي وزير." } },
  { id: "q38", rating: 1900, theme: "trap", fen: "rnbqk1nr/ppp2ppp/8/4P3/1BP5/8/PP2KpPP/RN1Q1BNR b kq - 1 7", side: "b", check: false, mate: null,
    solution: ["f2g1n"], san: "fxg1=N+",
    legal: ["a7a5", "a7a6", "b7b5", "b7b6", "b8a6", "b8c6", "b8d7", "c7c5", "c7c6", "c8d7", "c8e6", "c8f5", "c8g4", "c8h3", "d8d1", "d8d2", "d8d3", "d8d4", "d8d5", "d8d6", "d8d7", "d8e7", "d8f6", "d8g5", "d8h4", "f2g1b", "f2g1n", "f2g1q", "f2g1r", "f7f5", "f7f6", "g7g5", "g7g6", "g8e7", "g8f6", "g8h6", "h7h5", "h7h6"],
    explain: { fr: "Piège de Lasker : promotion en cavalier avec échec, puis Bg4+ gagne la dame.", en: "Lasker trap: promote to a knight with check, then Bg4+ wins the queen.", ar: "فخ لاسكر: ترقية لعود بإشيك، ومن بعد Bg4+ كيربح الوزير." } },
  { id: "q23", rating: 2000, theme: "study", fen: "8/2P5/8/8/3r4/8/2K5/k7 w - - 0 1", side: "w", check: false, mate: null,
    solution: ["c7c8r"], san: "c8=R",
    legal: ["c2b3", "c2c1", "c2c3", "c7c8b", "c7c8n", "c7c8q", "c7c8r"],
    explain: { fr: "Position de Saavedra : c8=D ? Rc4+ ! force le pat. Avec une tour, les Blancs gagnent.", en: "Saavedra position: c8=Q? Rc4+! forces stalemate. With a rook, White wins.", ar: "وضعية ساڤيدرا: إلا رقيتي لوزير، Rc4+ كتدير پات. بالطابية، الأبيض كيربح." } },
  { id: "q24", rating: 2000, theme: "study", fen: "7K/8/k1P5/7p/8/8/8/8 w - - 0 1", side: "w", check: false, mate: null,
    solution: ["h8g7"], san: "Kg7",
    legal: ["c6c7", "h8g7", "h8g8", "h8h7"],
    explain: { fr: "Étude de Réti : le roi poursuit le pion h et soutient c6 en même temps. Nulle !", en: "Réti's study: the king chases the h-pawn and supports c6 at the same time. A draw!", ar: "دراسة ريتي: الملك كيتبع البيدق h وكيعاون c6 ف نفس الوقت. تعادل!" } },
];

export const PLACEMENT_COUNT = 10;
export const PLACEMENT_START = 800;      // première question vers 800
export const PLACEMENT_MIN = 400;
export const PLACEMENT_MAX = 2000;
const STEPS = [400, 300, 250, 200, 150, 150, 100, 100, 100, 100];
const clamp = (n: number) => Math.max(PLACEMENT_MIN, Math.min(PLACEMENT_MAX, n));

export const CATEGORY_OF: Record<PlacementTheme, PlacementCategory> = {
  piece: 'tactique', fork: 'tactique', pin: 'tactique', skewer: 'tactique', discovered: 'tactique',
  mate1: 'mat', mate2: 'mat', mate3: 'mat', backrank: 'mat', smothered: 'mat', quiet: 'mat',
  trap: 'ouverture', promotion: 'finale', breakthrough: 'finale', study: 'finale',
};

const byId = new Map(PLACEMENT_QUESTIONS.map((q) => [q.id, q]));
export const placementQuestion = (id: string) => byId.get(id);
export const isRight = (q: PlacementQuestion, move: string) => q.solution.includes(move);

// Niveau visé pour la prochaine question, d'après les réponses déjà données
export function placementTarget(done: boolean[]) {
  let target = PLACEMENT_START;
  done.forEach((ok, i) => { target = clamp(target + (ok ? 1 : -1) * (STEPS[i] ?? 100)); });
  return target;
}

// Prochaine question : la plus proche du niveau visé parmi celles pas encore posées (null : test fini)
export function nextPlacementQuestion(done: { id: string; ok: boolean }[], random = Math.random): PlacementQuestion | null {
  if (done.length >= PLACEMENT_COUNT) return null;
  const target = placementTarget(done.map((d) => d.ok));
  const used = new Set(done.map((d) => d.id));
  const left = PLACEMENT_QUESTIONS.filter((q) => !used.has(q.id));
  const gap = Math.min(...left.map((q) => Math.abs(q.rating - target)));
  const near = left.filter((q) => Math.abs(q.rating - target) === gap);
  return near[Math.floor(random() * near.length)] ?? null;
}

// Elo estimé : le niveau le plus probable vu les réponses (chance de trouver = 1 / (1 + 10^((question - joueur) / 300))),
// avec un léger a priori autour de 900. Arrondi à 25, entre 400 et 2000.
export function placementElo(results: { rating: number; ok: boolean }[]) {
  let best = PLACEMENT_START, bestScore = -Infinity;
  for (let r = 300; r <= 2100; r += 10) {
    let score = -((r - 900) ** 2) / (2 * 500 ** 2);
    for (const q of results) {
      const p = 1 / (1 + 10 ** ((q.rating - r) / 300));
      score += Math.log(q.ok ? p : 1 - p);
    }
    if (score > bestScore) { bestScore = score; best = r; }
  }
  return clamp(Math.round(best / 25) * 25);
}

export interface PlacementAnswer { id: string; move: string }      // move : coup UCI, ou '' (je ne sais pas)
export interface PlacementResult {
  elo: number;
  right: number;
  answers: { id: string; ok: boolean; rating: number; theme: PlacementTheme }[];
  categories: Record<PlacementCategory, { right: number; total: number }>;
}

// Correction complète (la page et le serveur font la même). null si les réponses ne sont pas valables.
export function gradePlacement(answers: unknown): PlacementResult | null {
  if (!Array.isArray(answers) || answers.length !== PLACEMENT_COUNT) return null;
  const seen = new Set<string>();
  const out: PlacementResult['answers'] = [];
  for (const a of answers) {
    if (!a || typeof a !== 'object') return null;
    const { id, move } = a as Record<string, unknown>;
    const q = typeof id === 'string' ? byId.get(id) : undefined;
    if (!q || seen.has(q.id) || typeof move !== 'string' || !/^([a-h][1-8][a-h][1-8][qrbn]?)?$/.test(move)) return null;
    seen.add(q.id);
    out.push({ id: q.id, ok: isRight(q, move), rating: q.rating, theme: q.theme });
  }
  const categories = { tactique: { right: 0, total: 0 }, mat: { right: 0, total: 0 }, ouverture: { right: 0, total: 0 }, finale: { right: 0, total: 0 } };
  for (const a of out) { const c = categories[CATEGORY_OF[a.theme]]; c.total++; if (a.ok) c.right++; }
  return { elo: placementElo(out), right: out.filter((a) => a.ok).length, answers: out, categories };
}
