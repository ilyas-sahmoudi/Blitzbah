#include "Board.h"

#include <cstdlib>
#include <sstream>

namespace {

const char* START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const int KNIGHT_OFFSETS[8][2] = {{-2, -1}, {-2, 1}, {-1, -2}, {-1, 2},
                                  {1, -2},  {1, 2},  {2, -1},  {2, 1}};
const int KING_OFFSETS[8][2] = {{-1, -1}, {-1, 0}, {-1, 1}, {0, -1},
                                {0, 1},   {1, -1}, {1, 0},  {1, 1}};
const int ROOK_DIRECTIONS[4][2] = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}};
const int BISHOP_DIRECTIONS[4][2] = {{-1, -1}, {-1, 1}, {1, -1}, {1, 1}};
const int QUEEN_DIRECTIONS[8][2] = {{-1, 0}, {1, 0},  {0, -1}, {0, 1},
                                    {-1, -1}, {-1, 1}, {1, -1}, {1, 1}};

bool onBoard(int row, int col) {
    return row >= 0 && row < 8 && col >= 0 && col < 8;
}

char pieceToChar(const Piece& p) {
    char c = ' ';
    switch (p.type) {
    case PieceType::Pawn:   c = 'p'; break;
    case PieceType::Knight: c = 'n'; break;
    case PieceType::Bishop: c = 'b'; break;
    case PieceType::Rook:   c = 'r'; break;
    case PieceType::Queen:  c = 'q'; break;
    case PieceType::King:   c = 'k'; break;
    default: return ' ';
    }
    return p.color == PieceColor::White ? static_cast<char>(c - 'a' + 'A') : c;
}

PieceType charToType(char c) {
    switch (c) {
    case 'p': case 'P': return PieceType::Pawn;
    case 'n': case 'N': return PieceType::Knight;
    case 'b': case 'B': return PieceType::Bishop;
    case 'r': case 'R': return PieceType::Rook;
    case 'q': case 'Q': return PieceType::Queen;
    case 'k': case 'K': return PieceType::King;
    default: return PieceType::None;
    }
}

char sanLetter(PieceType type) {
    switch (type) {
    case PieceType::Knight: return 'N';
    case PieceType::Bishop: return 'B';
    case PieceType::Rook:   return 'R';
    case PieceType::Queen:  return 'Q';
    case PieceType::King:   return 'K';
    default: return '?';
    }
}

// Nombres aléatoires fixes pour le hachage de Zobrist (toujours les mêmes à chaque lancement).
struct ZobristKeys {
    std::uint64_t pieces[2][6][64];
    std::uint64_t blackToMove;
    std::uint64_t castling[4];
    std::uint64_t enPassantFile[8];

    ZobristKeys() {
        std::uint64_t state = 0x9E3779B97F4A7C15ULL;
        auto next = [&state]() {
            std::uint64_t z = (state += 0x9E3779B97F4A7C15ULL);
            z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9ULL;
            z = (z ^ (z >> 27)) * 0x94D049BB133111EBULL;
            return z ^ (z >> 31);
        };
        for (auto& color : pieces)
            for (auto& type : color)
                for (auto& square : type) square = next();
        blackToMove = next();
        for (auto& k : castling) k = next();
        for (auto& k : enPassantFile) k = next();
    }
};

const ZobristKeys& zobrist() {
    static const ZobristKeys keys;
    return keys;
}

std::string squareName(int row, int col) {
    std::string s;
    s += static_cast<char>('a' + col);
    s += static_cast<char>('8' - row);
    return s;
}

}  // namespace

Board::Board() {
    reset();
}

void Board::reset() {
    loadFEN(START_FEN);
}

// =====================================================
// FEN
// =====================================================

bool Board::loadFEN(const std::string& fen) {
    std::istringstream in(fen);
    std::string placement, side, castling, enPassant;
    int halfmove = 0, fullmove = 1;
    if (!(in >> placement >> side >> castling >> enPassant)) return false;
    in >> halfmove >> fullmove;

    Piece newSquares[8][8];
    int row = 0, col = 0;
    for (char c : placement) {
        if (c == '/') {
            if (col != 8) return false;
            row++;
            col = 0;
        } else if (c >= '1' && c <= '8') {
            col += c - '0';
        } else {
            PieceType type = charToType(c);
            if (type == PieceType::None || !onBoard(row, col)) return false;
            PieceColor color = (c >= 'A' && c <= 'Z') ? PieceColor::White : PieceColor::Black;
            newSquares[row][col] = Piece(type, color);
            col++;
        }
        if (col > 8) return false;
    }
    if (row != 7 || col != 8) return false;
    if (side != "w" && side != "b") return false;

    int epRow = -1, epCol = -1;
    if (enPassant != "-") {
        if (enPassant.size() != 2) return false;
        epCol = enPassant[0] - 'a';
        epRow = '8' - enPassant[1];
        if (!onBoard(epRow, epCol)) return false;
    }

    for (int r = 0; r < 8; r++)
        for (int c = 0; c < 8; c++)
            squares[r][c] = newSquares[r][c];

    turn = (side == "w") ? PieceColor::White : PieceColor::Black;
    whiteKingSide = castling.find('K') != std::string::npos;
    whiteQueenSide = castling.find('Q') != std::string::npos;
    blackKingSide = castling.find('k') != std::string::npos;
    blackQueenSide = castling.find('q') != std::string::npos;
    enPassantRow = epRow;
    enPassantCol = epCol;
    halfmoveClock = halfmove;
    fullmoves = fullmove > 0 ? fullmove : 1;
    previousMove = Move();

    positionHistory.clear();
    positionHistory.push_back(positionKey());
    hashHistory.clear();
    hashHistory.push_back(hash());
    return true;
}

std::uint64_t Board::hash() const {
    const ZobristKeys& keys = zobrist();
    std::uint64_t h = 0;
    for (int r = 0; r < 8; r++) {
        for (int c = 0; c < 8; c++) {
            const Piece& p = squares[r][c];
            if (p.isEmpty()) continue;
            int color = (p.color == PieceColor::White) ? 0 : 1;
            int type = static_cast<int>(p.type) - 1;
            h ^= keys.pieces[color][type][r * 8 + c];
        }
    }
    if (turn == PieceColor::Black) h ^= keys.blackToMove;
    if (whiteKingSide) h ^= keys.castling[0];
    if (whiteQueenSide) h ^= keys.castling[1];
    if (blackKingSide) h ^= keys.castling[2];
    if (blackQueenSide) h ^= keys.castling[3];
    if (enPassantCol >= 0) h ^= keys.enPassantFile[enPassantCol];
    return h;
}

std::string Board::toFEN() const {
    std::string fen;
    for (int r = 0; r < 8; r++) {
        int empty = 0;
        for (int c = 0; c < 8; c++) {
            if (squares[r][c].isEmpty()) {
                empty++;
            } else {
                if (empty > 0) fen += static_cast<char>('0' + empty);
                empty = 0;
                fen += pieceToChar(squares[r][c]);
            }
        }
        if (empty > 0) fen += static_cast<char>('0' + empty);
        if (r < 7) fen += '/';
    }

    fen += (turn == PieceColor::White) ? " w " : " b ";

    std::string castling;
    if (whiteKingSide) castling += 'K';
    if (whiteQueenSide) castling += 'Q';
    if (blackKingSide) castling += 'k';
    if (blackQueenSide) castling += 'q';
    fen += castling.empty() ? "-" : castling;

    fen += ' ';
    fen += (enPassantRow >= 0) ? squareName(enPassantRow, enPassantCol) : "-";
    fen += ' ' + std::to_string(halfmoveClock) + ' ' + std::to_string(fullmoves);
    return fen;
}

// =====================================================
// GÉNÉRATION DES COUPS
// =====================================================

void Board::addStepMoves(int row, int col, const int offsets[][2], int count,
                         std::vector<Move>& moves) const {
    PieceColor color = squares[row][col].color;
    for (int i = 0; i < count; i++) {
        int r = row + offsets[i][0];
        int c = col + offsets[i][1];
        if (!onBoard(r, c)) continue;
        if (squares[r][c].color != color) moves.emplace_back(row, col, r, c);
    }
}

void Board::addSlidingMoves(int row, int col, const int directions[][2], int count,
                            std::vector<Move>& moves) const {
    PieceColor color = squares[row][col].color;
    for (int i = 0; i < count; i++) {
        int r = row + directions[i][0];
        int c = col + directions[i][1];
        while (onBoard(r, c)) {
            if (squares[r][c].isEmpty()) {
                moves.emplace_back(row, col, r, c);
            } else {
                if (squares[r][c].color != color) moves.emplace_back(row, col, r, c);
                break;
            }
            r += directions[i][0];
            c += directions[i][1];
        }
    }
}

void Board::addPawnMoves(int row, int col, std::vector<Move>& moves) const {
    PieceColor color = squares[row][col].color;
    int dir = (color == PieceColor::White) ? -1 : 1;
    int startRow = (color == PieceColor::White) ? 6 : 1;
    int lastRow = (color == PieceColor::White) ? 0 : 7;

    auto addMove = [&](int toRow, int toCol) {
        if (toRow == lastRow) {
            for (PieceType promo : {PieceType::Queen, PieceType::Rook,
                                    PieceType::Bishop, PieceType::Knight}) {
                moves.emplace_back(row, col, toRow, toCol, promo);
            }
        } else {
            moves.emplace_back(row, col, toRow, toCol);
        }
    };

    int oneStep = row + dir;
    if (onBoard(oneStep, col) && squares[oneStep][col].isEmpty()) {
        addMove(oneStep, col);
        int twoSteps = row + 2 * dir;
        if (row == startRow && squares[twoSteps][col].isEmpty()) {
            moves.emplace_back(row, col, twoSteps, col);
        }
    }

    for (int dc : {-1, 1}) {
        int c = col + dc;
        if (!onBoard(oneStep, c)) continue;
        const Piece& target = squares[oneStep][c];
        if (!target.isEmpty() && target.color != color) {
            addMove(oneStep, c);
        } else if (oneStep == enPassantRow && c == enPassantCol) {
            moves.emplace_back(row, col, oneStep, c);
        }
    }
}

void Board::addCastlingMoves(int row, int col, std::vector<Move>& moves) const {
    PieceColor color = squares[row][col].color;
    int homeRow = (color == PieceColor::White) ? 7 : 0;
    if (row != homeRow || col != 4) return;

    PieceColor enemy = opposite(color);
    bool kingSide = (color == PieceColor::White) ? whiteKingSide : blackKingSide;
    bool queenSide = (color == PieceColor::White) ? whiteQueenSide : blackQueenSide;
    if (!kingSide && !queenSide) return;
    if (isSquareAttacked(row, col, enemy)) return;

    if (kingSide && squares[row][7].is(PieceType::Rook, color) &&
        squares[row][5].isEmpty() && squares[row][6].isEmpty() &&
        !isSquareAttacked(row, 5, enemy) && !isSquareAttacked(row, 6, enemy)) {
        moves.emplace_back(row, 4, row, 6);
    }
    if (queenSide && squares[row][0].is(PieceType::Rook, color) &&
        squares[row][1].isEmpty() && squares[row][2].isEmpty() && squares[row][3].isEmpty() &&
        !isSquareAttacked(row, 3, enemy) && !isSquareAttacked(row, 2, enemy)) {
        moves.emplace_back(row, 4, row, 2);
    }
}

void Board::generatePseudoLegalMoves(std::vector<Move>& moves) const {
    for (int r = 0; r < 8; r++) {
        for (int c = 0; c < 8; c++) {
            const Piece& p = squares[r][c];
            if (p.color != turn) continue;
            switch (p.type) {
            case PieceType::Pawn:   addPawnMoves(r, c, moves); break;
            case PieceType::Knight: addStepMoves(r, c, KNIGHT_OFFSETS, 8, moves); break;
            case PieceType::Bishop: addSlidingMoves(r, c, BISHOP_DIRECTIONS, 4, moves); break;
            case PieceType::Rook:   addSlidingMoves(r, c, ROOK_DIRECTIONS, 4, moves); break;
            case PieceType::Queen:  addSlidingMoves(r, c, QUEEN_DIRECTIONS, 8, moves); break;
            case PieceType::King:
                addStepMoves(r, c, KING_OFFSETS, 8, moves);
                addCastlingMoves(r, c, moves);
                break;
            default: break;
            }
        }
    }
}

std::vector<Move> Board::legalMoves() const {
    std::vector<Move> pseudo;
    pseudo.reserve(64);
    generatePseudoLegalMoves(pseudo);

    std::vector<Move> legal;
    legal.reserve(pseudo.size());
    for (const Move& m : pseudo) {
        Board copy = *this;
        copy.positionHistory.clear();
        copy.applyMove(m, false);
        // Un coup est légal s'il ne laisse pas son propre roi en échec.
        if (!copy.isInCheck(turn)) legal.push_back(m);
    }
    return legal;
}

std::vector<Move> Board::pseudoLegalMoves() const {
    std::vector<Move> moves;
    moves.reserve(64);
    generatePseudoLegalMoves(moves);
    return moves;
}

std::vector<Move> Board::legalMovesFrom(int row, int col) const {
    std::vector<Move> result;
    for (const Move& m : legalMoves()) {
        if (m.fromRow == row && m.fromCol == col) result.push_back(m);
    }
    return result;
}

// =====================================================
// ATTAQUES ET ÉCHEC
// =====================================================

bool Board::isSquareAttacked(int row, int col, PieceColor attacker) const {
    // Pions : un pion blanc attaque vers le haut (ligne - 1).
    int pawnRow = (attacker == PieceColor::White) ? row + 1 : row - 1;
    for (int dc : {-1, 1}) {
        int c = col + dc;
        if (onBoard(pawnRow, c) && squares[pawnRow][c].is(PieceType::Pawn, attacker)) return true;
    }

    for (const auto& o : KNIGHT_OFFSETS) {
        int r = row + o[0], c = col + o[1];
        if (onBoard(r, c) && squares[r][c].is(PieceType::Knight, attacker)) return true;
    }

    for (const auto& o : KING_OFFSETS) {
        int r = row + o[0], c = col + o[1];
        if (onBoard(r, c) && squares[r][c].is(PieceType::King, attacker)) return true;
    }

    for (const auto& d : ROOK_DIRECTIONS) {
        int r = row + d[0], c = col + d[1];
        while (onBoard(r, c)) {
            const Piece& p = squares[r][c];
            if (!p.isEmpty()) {
                if (p.color == attacker &&
                    (p.type == PieceType::Rook || p.type == PieceType::Queen)) return true;
                break;
            }
            r += d[0];
            c += d[1];
        }
    }

    for (const auto& d : BISHOP_DIRECTIONS) {
        int r = row + d[0], c = col + d[1];
        while (onBoard(r, c)) {
            const Piece& p = squares[r][c];
            if (!p.isEmpty()) {
                if (p.color == attacker &&
                    (p.type == PieceType::Bishop || p.type == PieceType::Queen)) return true;
                break;
            }
            r += d[0];
            c += d[1];
        }
    }
    return false;
}

bool Board::findKing(PieceColor color, int& row, int& col) const {
    for (int r = 0; r < 8; r++) {
        for (int c = 0; c < 8; c++) {
            if (squares[r][c].is(PieceType::King, color)) {
                row = r;
                col = c;
                return true;
            }
        }
    }
    return false;
}

bool Board::isInCheck(PieceColor color) const {
    int row, col;
    if (!findKing(color, row, col)) return false;
    return isSquareAttacked(row, col, opposite(color));
}

bool Board::isCapture(const Move& move) const {
    if (!squares[move.toRow][move.toCol].isEmpty()) return true;
    // Prise en passant : le pion arrive sur une case vide en diagonale.
    return squares[move.fromRow][move.fromCol].type == PieceType::Pawn &&
           move.fromCol != move.toCol;
}

bool Board::isPromotionMove(int fromRow, int fromCol, int toRow) const {
    const Piece& p = squares[fromRow][fromCol];
    if (p.type != PieceType::Pawn) return false;
    return (p.color == PieceColor::White && toRow == 0) ||
           (p.color == PieceColor::Black && toRow == 7);
}

// =====================================================
// JOUER UN COUP
// =====================================================

bool Board::makeMove(const Move& move) {
    for (const Move& legal : legalMoves()) {
        if (legal == move) {
            applyMove(move, true);
            return true;
        }
    }
    return false;
}

void Board::applyMove(const Move& move, bool recordHistory) {
    Piece piece = squares[move.fromRow][move.fromCol];
    bool capture = isCapture(move);

    // Prise en passant : on retire le pion pris, qui est à côté.
    if (piece.type == PieceType::Pawn && move.fromCol != move.toCol &&
        squares[move.toRow][move.toCol].isEmpty()) {
        squares[move.fromRow][move.toCol] = Piece();
    }

    // Roque : le roi avance de deux cases, la tour saute par-dessus.
    if (piece.type == PieceType::King && std::abs(move.toCol - move.fromCol) == 2) {
        int row = move.fromRow;
        if (move.toCol == 6) {
            squares[row][5] = squares[row][7];
            squares[row][7] = Piece();
        } else {
            squares[row][3] = squares[row][0];
            squares[row][0] = Piece();
        }
    }

    squares[move.toRow][move.toCol] = piece;
    squares[move.fromRow][move.fromCol] = Piece();

    // Promotion (dame par défaut si aucune pièce n'est choisie).
    if (piece.type == PieceType::Pawn && (move.toRow == 0 || move.toRow == 7)) {
        PieceType promo = (move.promotion == PieceType::None) ? PieceType::Queen : move.promotion;
        squares[move.toRow][move.toCol] = Piece(promo, piece.color);
    }

    // Droits de roque : perdus si le roi ou une tour bouge, ou si une tour est prise.
    if (piece.type == PieceType::King) {
        if (piece.color == PieceColor::White) whiteKingSide = whiteQueenSide = false;
        else blackKingSide = blackQueenSide = false;
    }
    auto touchCorner = [this](int row, int col) {
        if (row == 7 && col == 0) whiteQueenSide = false;
        if (row == 7 && col == 7) whiteKingSide = false;
        if (row == 0 && col == 0) blackQueenSide = false;
        if (row == 0 && col == 7) blackKingSide = false;
    };
    touchCorner(move.fromRow, move.fromCol);
    touchCorner(move.toRow, move.toCol);

    // Case de prise en passant pour le prochain coup.
    if (piece.type == PieceType::Pawn && std::abs(move.toRow - move.fromRow) == 2) {
        enPassantRow = (move.fromRow + move.toRow) / 2;
        enPassantCol = move.fromCol;
    } else {
        enPassantRow = enPassantCol = -1;
    }

    halfmoveClock = (piece.type == PieceType::Pawn || capture) ? 0 : halfmoveClock + 1;
    if (turn == PieceColor::Black) fullmoves++;
    turn = opposite(turn);
    previousMove = move;

    if (recordHistory) {
        positionHistory.push_back(positionKey());
        hashHistory.push_back(hash());
    }
}

// =====================================================
// FIN DE PARTIE
// =====================================================

bool Board::hasInsufficientMaterial() const {
    int minorPieces = 0;
    int bishopSquareColor = -1;
    bool bishopsOnSameColor = true;
    bool onlyBishops = true;

    for (int r = 0; r < 8; r++) {
        for (int c = 0; c < 8; c++) {
            const Piece& p = squares[r][c];
            switch (p.type) {
            case PieceType::None:
            case PieceType::King:
                break;
            case PieceType::Knight:
                minorPieces++;
                onlyBishops = false;
                break;
            case PieceType::Bishop: {
                minorPieces++;
                int squareColor = (r + c) % 2;
                if (bishopSquareColor == -1) bishopSquareColor = squareColor;
                else if (bishopSquareColor != squareColor) bishopsOnSameColor = false;
                break;
            }
            default:
                return false;  // pion, tour ou dame : on peut encore mater
            }
        }
    }
    if (minorPieces <= 1) return true;
    return onlyBishops && bishopsOnSameColor;
}

GameStatus Board::status() const {
    if (legalMoves().empty()) {
        return isInCheck(turn) ? GameStatus::Checkmate : GameStatus::Stalemate;
    }
    if (halfmoveClock >= 100) return GameStatus::FiftyMoveRule;
    if (hasInsufficientMaterial()) return GameStatus::InsufficientMaterial;

    if (!positionHistory.empty()) {
        const std::string& current = positionHistory.back();
        int count = 0;
        for (const std::string& key : positionHistory) {
            if (key == current) count++;
        }
        if (count >= 3) return GameStatus::ThreefoldRepetition;
    }
    return GameStatus::Ongoing;
}

std::string Board::positionKey() const {
    // Même position = mêmes pièces, même joueur, mêmes droits de roque et de prise en passant.
    // La case en passant ne compte que si un pion peut vraiment prendre.
    Board copy = *this;
    if (enPassantRow >= 0) {
        int pawnRow = (turn == PieceColor::White) ? enPassantRow + 1 : enPassantRow - 1;
        bool canTake = false;
        for (int dc : {-1, 1}) {
            int c = enPassantCol + dc;
            if (onBoard(pawnRow, c) && squares[pawnRow][c].is(PieceType::Pawn, turn)) canTake = true;
        }
        if (!canTake) copy.enPassantRow = copy.enPassantCol = -1;
    }
    std::string fen = copy.toFEN();
    std::size_t end = fen.rfind(' ');
    end = fen.rfind(' ', end - 1);
    return fen.substr(0, end);
}

// =====================================================
// NOTATION ALGÉBRIQUE
// =====================================================

std::string Board::toSAN(const Move& move) const {
    const Piece& piece = squares[move.fromRow][move.fromCol];
    std::string san;

    if (piece.type == PieceType::King && std::abs(move.toCol - move.fromCol) == 2) {
        san = (move.toCol == 6) ? "O-O" : "O-O-O";
    } else {
        bool capture = isCapture(move);
        if (piece.type == PieceType::Pawn) {
            if (capture) {
                san += static_cast<char>('a' + move.fromCol);
                san += 'x';
            }
            san += squareName(move.toRow, move.toCol);
            if (move.toRow == 0 || move.toRow == 7) {
                PieceType promo = (move.promotion == PieceType::None) ? PieceType::Queen
                                                                      : move.promotion;
                san += '=';
                san += sanLetter(promo);
            }
        } else {
            san += sanLetter(piece.type);

            // Si une autre pièce du même type peut aller sur la même case, on précise laquelle.
            bool ambiguous = false, sameCol = false, sameRow = false;
            for (const Move& other : legalMoves()) {
                if (other.toRow != move.toRow || other.toCol != move.toCol) continue;
                if (other.fromRow == move.fromRow && other.fromCol == move.fromCol) continue;
                if (squares[other.fromRow][other.fromCol].type != piece.type) continue;
                ambiguous = true;
                if (other.fromCol == move.fromCol) sameCol = true;
                if (other.fromRow == move.fromRow) sameRow = true;
            }
            if (ambiguous) {
                if (!sameCol) {
                    san += static_cast<char>('a' + move.fromCol);
                } else if (!sameRow) {
                    san += static_cast<char>('8' - move.fromRow);
                } else {
                    san += squareName(move.fromRow, move.fromCol);
                }
            }
            if (capture) san += 'x';
            san += squareName(move.toRow, move.toCol);
        }
    }

    Board after = *this;
    after.applyMove(move, false);
    if (after.isInCheck(after.turn)) {
        san += after.legalMoves().empty() ? '#' : '+';
    }
    return san;
}

// =====================================================
// NOTATION UCI
// =====================================================

std::string Board::toUCI(const Move& move) {
    if (!move.isValid()) return "";
    std::string text;
    text += static_cast<char>('a' + move.fromCol);
    text += static_cast<char>('8' - move.fromRow);
    text += static_cast<char>('a' + move.toCol);
    text += static_cast<char>('8' - move.toRow);
    switch (move.promotion) {
    case PieceType::Queen: text += 'q'; break;
    case PieceType::Rook: text += 'r'; break;
    case PieceType::Bishop: text += 'b'; break;
    case PieceType::Knight: text += 'n'; break;
    default: break;
    }
    return text;
}

Move Board::moveFromUCI(const std::string& text) const {
    for (const Move& move : legalMoves()) {
        if (toUCI(move) == text) return move;
    }
    return Move();
}
