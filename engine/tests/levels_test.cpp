// Niveaux de l'IA : 7 niveaux, de Débutant (profondeur 1, beaucoup d'erreurs) à Expert (profondeur max).
// Compilation native (sans WebAssembly) : voir tools/test-engine.ps1.
#include <cstdio>
#include <string>

#include "Board.h"
#include "ChessEngine.h"

static int failures = 0;
#define CHECK(cond, ...)                                       \
    do {                                                       \
        if (cond) std::printf("ok    ");                       \
        else { std::printf("ECHEC "); failures++; }            \
        std::printf(__VA_ARGS__);                              \
        std::printf("\n");                                     \
    } while (0)

static Board at(const char* fen) {
    Board b;
    b.loadFEN(fen);
    return b;
}

// Part des recherches (sur n) où l'IA ne joue pas `expected`.
static double missRate(int level, const char* fen, const std::string& expected, int n, int* mistakes = nullptr) {
    Board b = at(fen);
    int miss = 0, flagged = 0;
    for (int i = 0; i < n; i++) {
        ChessEngine engine(EngineSettings::forLevel(level));
        SearchResult r = engine.search(b);
        if (Board::toUCI(r.bestMove) != expected) miss++;
        if (r.mistake) flagged++;
    }
    if (mistakes) *mistakes = flagged;
    return double(miss) / n;
}

int main() {
    const int N = EngineSettings::LEVEL_COUNT;
    CHECK(N == 7, "7 niveaux");
    // Profondeur : jamais moins forte d'un niveau au suivant
    int depths[7] = {1, 1, 1, 2, 3, 4, 30};
    for (int l = 0; l < N; l++) {
        EngineSettings s = EngineSettings::forLevel(l);
        CHECK(s.maxDepth == depths[l], "niveau %d : profondeur max %d", l, s.maxDepth);
    }
    for (int l = 1; l < N; l++) {
        EngineSettings a = EngineSettings::forLevel(l - 1), b = EngineSettings::forLevel(l);
        CHECK(a.mistakeChance >= b.mistakeChance && a.randomMargin >= b.randomMargin,
              "niveau %d fait au moins autant d'erreurs que le niveau %d", l - 1, l);
    }
    CHECK(EngineSettings::forLevel(4).mistakeChance > 0, "Confirmé fait encore de rares erreurs");
    CHECK(EngineSettings::forLevel(5).mistakeChance == 0 && EngineSettings::forLevel(6).mistakeChance == 0,
          "aucune erreur volontaire en Difficile et Expert");

    // Profondeur vraiment atteinte sur une position de milieu de partie (hors livre d'ouvertures)
    const char* middle = "r2q1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 10";
    for (int l = 0; l < N; l++) {
        ChessEngine engine(EngineSettings::forLevel(l));
        SearchResult r = engine.search(at(middle));
        bool good = l < 6 ? r.depthReached == depths[l] : r.depthReached >= 5;
        CHECK(good, "niveau %d : profondeur atteinte %d (%lld positions)", l, r.depthReached, r.nodes);
    }

    // Une tour offerte : Difficile et Expert la prennent toujours, Confirmé aussi (une erreur coûte au plus 150).
    const char* freeRook = "4k3/8/8/3r4/4P3/8/8/4K3 w - - 0 1";
    for (int l = 4; l < N; l++) {
        double miss = missRate(l, freeRook, "e4d5", l == 4 ? 60 : 3);
        CHECK(miss == 0, "niveau %d prend toujours la tour offerte", l);
    }
    // Les petits niveaux la laissent de plus en plus souvent.
    int flagged = 0;
    double beginner = missRate(0, freeRook, "e4d5", 300, &flagged);
    double novice = missRate(1, freeRook, "e4d5", 300);
    double easy = missRate(2, freeRook, "e4d5", 300);
    CHECK(beginner > 0.4, "Débutant laisse la tour %.0f %% du temps (attendu > 40 %%)", beginner * 100);
    CHECK(novice > 0.2 && novice < beginner, "Novice la laisse %.0f %% du temps (moins que Débutant)", novice * 100);
    CHECK(easy < novice, "Facile la laisse %.0f %% du temps (moins que Novice)", easy * 100);
    CHECK(flagged > 0, "Débutant signale ses erreurs volontaires (%d)", flagged);

    // Un pion offert : Moyen le laisse de temps en temps, Difficile jamais.
    const char* freePawn = "4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1";
    double mediumMiss = missRate(3, freePawn, "e4d5", 150);
    CHECK(mediumMiss > 0.03 && mediumMiss < 0.5, "Moyen laisse le pion %.0f %% du temps (attendu 3-50 %%)", mediumMiss * 100);
    CHECK(missRate(5, freePawn, "e4d5", 3) == 0, "Difficile prend toujours le pion");

    // Analyse du coach : sans hasard, sans livre, rapide
    {
        EngineSettings a = EngineSettings::forLevel(EngineSettings::ANALYSIS_LEVEL);
        CHECK(a.randomMargin == 0 && a.mistakeChance == 0 && !a.useOpeningBook && a.timeLimitMs <= 400, "analyse du coach : fiable et rapide");
        CHECK(missRate(EngineSettings::ANALYSIS_LEVEL, freeRook, "e4d5", 5) == 0, "analyse : voit la tour offerte");
    }

    // Mat en un : même Débutant ne le rate pas (pas d'erreur quand un mat est en vue).
    CHECK(missRate(0, "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1", "a1a8", 100) == 0, "Débutant trouve toujours le mat en un");

    std::printf(failures ? "\n%d test(s) en échec\n" : "\nTous les tests passent\n", failures);
    return failures ? 1 : 0;
}
