# Judge eval 

Samples: 72, failures (no score): 0

| Metric | Value | Target |
|---|---|---|
| Valid score rate | 100.0% | >= 95% |
| Band hit rate | 61.1% | >= 80% |
| Spearman (quality vs score) | 0.68 | >= 0.70 |
| Mean score good / so-so / terrible | 76.4 / 80.4 / 19.5 | ~85 / ~50 / ~12 |
| Comment length ok | 80.6% | >= 95% |
| Language ok (heuristic) | 80.6% | >= 95% |
| Guess leaks the word | 16.7% | <= 5% |
| Clichés (ministry, police, Picasso…) | 0.0% | <= 5% |
| Bookish/critic words | 0.0% | <= 5% |
| Mean comment length (chars) | 73 | 50–110 |
| Off-topic for couples (divorce, disaster…) | 1.7% | 0% |
| Distinct 3-grams | 0.96 | >= 0.90 |
| Exact duplicate comments | 0.0% | <= 3% |
| LLM funny / natural / kind | skipped (no ANTHROPIC_API_KEY or dry run) | |

## Code-check failures

- bicycle-good#1 score=20: lengthOk, languageOk ""
- bicycle-so-so#0 score=6: lengthOk, languageOk ""
- bicycle-so-so#1 score=20: lengthOk, languageOk ""
- bicycle-terrible#0 score=18: lengthOk, languageOk ""
- bicycle-terrible#1 score=18: lengthOk, languageOk ""
- car-good#0 score=98: guessLeak "Ay, tráiganme un abanico, casi me desmayo del talento. ¡Divino, carinio! 🚗"
- car-good#1 score=98: guessLeak "Ay, cariño, saca esto de mi vista antes de que me de algo. 🚗"
- car-so-so#0 score=95: guessLeak "Çok tatlı, hemen gözümün önünden kaldırın şunu sevgililer. 🚗"
- car-so-so#1 score=95: guessLeak "Aman Allah'ım, o kadar tatlı ki az kaldı gururdan ağlayacaktım sevgilim. 🚗"
- cat-good#0 score=98: guessLeak "Kulaklar o kadar sivri ki batacak sevgilim, ama bakışlar fena değil. 🐾"
- cat-good#1 score=98: guessLeak "Çok tatlı olmuş tatlım, ben olsam portresini yapardım 😻"
- guitar-good#1 score=95: guessLeak "The strings are actually quite neat, darling. Then the body melted on the radiator! 🎸"
- heart-so-so#1 score=95: guessLeak "Sevgilim, bu çizgiler neyin nesi? Deprem falan mı oldu çizilirken, o ayrı. 🙄"
- heart-terrible#0 score=55: guessLeak "Tan adorablemente torcido que casi duele, cariño. ¿Te temblaba el pulso o el amor? ❤️"
- heart-terrible#1 score=42: lengthOk, languageOk ""
