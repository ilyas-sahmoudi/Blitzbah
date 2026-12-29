#include "Pgn.h"

#include <cctype>
#include <sstream>

namespace {

// Retire les signes qui ne changent pas le coup : échec (+), mat (#), annotations (!, ?).
std::string cleanSan(const std::string& san) {
    std::string result;
    for (char c : san) {
        if (c == '+' || c == '#' || c == '!' || c == '?') continue;
        result += c;
    }
    // "0-0" s'écrit parfois avec des zéros.
    for (char& c : result) {
        if (c == '0') c = 'O';
    }
    return result;
}

bool isResult(const std::string& token) {
    return token == "1-0" || token == "0-1" || token == "1/2-1/2" || token == "*";
}

}  // namespace

namespace Pgn {

bool findMove(const Board& board, const std::string& san, Move& move) {
    std::string wanted = cleanSan(san);
    for (const Move& m : board.legalMoves()) {
        if (cleanSan(board.toSAN(m)) == wanted) {
            move = m;
            return true;
        }
    }
    return false;
}

std::string write(const PgnGame& game) {
    std::ostringstream out;

    // Les sept balises obligatoires, dans l'ordre officiel, puis les autres.
    const char* order[] = {"Event", "Site", "Date", "Round", "White", "Black", "Result"};
    std::map<std::string, std::string> tags = game.tags;
    if (!tags.count("Result")) tags["Result"] = "*";
    for (const char* name : order) {
        auto it = tags.find(name);
        out << "[" << name << " \"" << (it != tags.end() ? it->second : "?") << "\"]\n";
        if (it != tags.end()) tags.erase(it);
    }
    if (!game.startFen.empty()) {
        tags["SetUp"] = "1";
        tags["FEN"] = game.startFen;
    }
    for (const auto& [name, value] : tags) {
        out << "[" << name << " \"" << value << "\"]\n";
    }
    out << "\n";

    Board board;
    if (!game.startFen.empty()) board.loadFEN(game.startFen);

    std::string line;
    auto add = [&](const std::string& token) {
        if (line.size() + token.size() + 1 > 80) {
            out << line << "\n";
            line.clear();
        }
        if (!line.empty()) line += ' ';
        line += token;
    };

    bool first = true;
    for (const Move& m : game.moves) {
        if (board.sideToMove() == PieceColor::White) {
            add(std::to_string(board.fullmoveNumber()) + ".");
        } else if (first) {
            add(std::to_string(board.fullmoveNumber()) + "...");
        }
        add(board.toSAN(m));
        board.applyMove(m, true);
        first = false;
    }
    add(game.tags.count("Result") ? game.tags.at("Result") : "*");
    out << line << "\n";
    return out.str();
}

bool read(const std::string& text, PgnGame& game, std::string& error) {
    game = PgnGame();
    std::string movetext;

    // 1) Les balises entre crochets.
    std::istringstream lines(text);
    std::string lineText;
    while (std::getline(lines, lineText)) {
        std::size_t start = lineText.find_first_not_of(" \t\r");
        if (start != std::string::npos && lineText[start] == '[') {
            std::size_t space = lineText.find(' ', start);
            std::size_t q1 = lineText.find('"', start);
            std::size_t q2 = lineText.rfind('"');
            if (space != std::string::npos && q1 != std::string::npos && q2 > q1) {
                game.tags[lineText.substr(start + 1, space - start - 1)] =
                    lineText.substr(q1 + 1, q2 - q1 - 1);
            }
        } else {
            movetext += lineText + ' ';
        }
    }

    // 2) On enlève les commentaires {…}, (variantes) et ;… jusqu'à la fin de ligne.
    std::string cleaned;
    int braces = 0, parens = 0;
    for (char c : movetext) {
        if (c == '{') braces++;
        else if (c == '}') braces = braces > 0 ? braces - 1 : 0;
        else if (c == '(' && braces == 0) parens++;
        else if (c == ')' && braces == 0) parens = parens > 0 ? parens - 1 : 0;
        else if (braces == 0 && parens == 0) cleaned += c;
    }

    Board board;
    if (game.tags.count("FEN")) {
        game.startFen = game.tags["FEN"];
        if (!board.loadFEN(game.startFen)) {
            error = "Position de départ (FEN) invalide.";
            return false;
        }
    }

    // 3) Les coups.
    std::istringstream tokens(cleaned);
    std::string token;
    while (tokens >> token) {
        if (isResult(token) || token[0] == '$') continue;
        // "12." ou "12..." ou "12.e4" : on retire le numéro du coup.
        std::size_t i = 0;
        while (i < token.size() && std::isdigit(static_cast<unsigned char>(token[i]))) i++;
        if (i > 0 && i < token.size() && token[i] == '.') {
            while (i < token.size() && token[i] == '.') i++;
            token = token.substr(i);
        } else if (i == token.size()) {
            continue;
        }
        if (token.empty()) continue;

        Move move;
        if (!findMove(board, token, move)) {
            error = "Coup illisible ou illégal : " + token;
            return false;
        }
        board.applyMove(move, true);
        game.moves.push_back(move);
    }
    return true;
}

}  // namespace Pgn
