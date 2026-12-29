// Étape 4 : niveaux de l'IA (profondeur 1/3/5/max, erreurs volontaires aux niveaux bas).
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
    // Réglages des quatre niveaux
    int depths[4] = {1, 3, 5, 30};
    for (int l = 0; l < 4; l++) {
        EngineSettings s = EngineSettings::forLevel(l);
        CHECK(s.maxDepth == depths[l], "niveau %d : profondeur max %d", l, s.maxDepth);
    }
    CHECK(EngineSettings::forLevel(0).mistakeChance > EngineSettings::forLevel(1).mistakeChance &&
          EngineSettings::forLevel(1).mistakeChance > 0, "erreurs volontaires : Facile > Moyen > 0");
    CHECK(EngineSettings::forLevel(2).mistakeChance == 0 && EngineSettings::forLevel(3).mistakeChance == 0,
          "aucune erreur volontaire en Difficile et Très difficile");

    // Profondeur vraiment atteinte sur une position de milieu de partie (hors livre d'ouvertures)
    const char* middle = "r2q1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R2Q1RK1 w - - 0 10";
    for (int l = 0; l < 4; l++) {
        ChessEngine engine(EngineSettings::forLevel(l));
        SearchResult r = engine.search(at(middle));
        bool good = l < 3 ? r.depthReached == depths[l] : r.depthReached >= 6;
        CHECK(good, "niveau %d : profondeur atteinte %d (%lld positions)", l, r.depthReached, r.nodes);
    }

    // Une tour offerte : les forts la prennent toujours, Facile la laisse parfois.
    const char* freeRook = "4k3/8/8/3r4/4P3/8/8/4K3 w - - 0 1";
    for (int l = 2; l < 4; l++) {
        double miss = missRate(l, freeRook, "e4d5", 3);
        CHECK(miss == 0, "niveau %d prend toujours la tour offerte", l);
    }
    CHECK(missRate(1, freeRook, "e4d5", 60) == 0, "Moyen prend toujours la tour (une erreur coûte au plus 250)");
    int flagged = 0;
    double easyMiss = missRate(0, freeRook, "e4d5", 300, &flagged);
    CHECK(easyMiss > 0.15 && easyMiss < 0.6, "Facile laisse la tour %.0f %% du temps (attendu 15-60 %%)", easyMiss * 100);
    CHECK(flagged > 0, "Facile signale ses erreurs volontaires (%d)", flagged);

    // Un pion offert : Moyen le laisse de temps en temps.
    const char* freePawn = "4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1";
    double mediumMiss = missRate(1, freePawn, "e4d5", 150);
    CHECK(mediumMiss > 0.03 && mediumMiss < 0.4, "Moyen laisse le pion %.0f %% du temps (attendu 3-40 %%)", mediumMiss * 100);
    CHECK(missRate(2, freePawn, "e4d5", 3) == 0, "Difficile prend toujours le pion");

    // Mat en un : même Facile ne le rate pas (pas d'erreur quand un mat est en vue).
    CHECK(missRate(0, "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1", "a1a8", 100) == 0, "Facile trouve toujours le mat en un");

    std::printf(failures ? "\n%d test(s) en échec\n" : "\nTous les tests passent\n", failures);
    return failures ? 1 : 0;
}
