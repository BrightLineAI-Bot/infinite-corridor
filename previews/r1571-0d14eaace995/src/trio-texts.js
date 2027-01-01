// The Infinite Trio (2026-12-29): the three texts the floating crystals recite (infinite-trio.ts), each split into
// passages that are recited in order, one a meeting. Data only.
//
// Sources and the public domain:
// - "The Universal Library" ("Die Universalbibliothek"), Kurd Laßwitz (Lasswitz), dated 1904 in the edition used. The German
//   original is in the public domain (Laßwitz died in 1910). The English below is a fresh translation written for this
//   game from the German text of Projekt Gutenberg-DE, "Bis zum Nullpunkt des Seins und andere Science-Fiction-
//   Erzählungen" (2017), chapter 11 (https://projekt-gutenberg.org/authors/kurd-lasswitz/books/bis-zum-nullpunkt-des-seins-
//   und-andere-science-fiction-erzaehlungen/chapter/11), checked 2026-12-29. It does not use or follow any published
//   English translation (the 1958 one is not public domain). Abridged to eleven passages in the story's order; words
//   left out are marked "…". The people are the story's own: Professor Wallhausen, his wife, their niece Susanne
//   Briggen (who does not speak in these passages) and Max Burkel, a magazine editor visiting them.
// - "Flatland: A Romance of Many Dimensions", Edwin A. Abbott, 1884 (by "A Square"). Public domain. Checked against the
//   Project Gutenberg plain text, ebook #201 (https://www.gutenberg.org/cache/epub/201/pg201.txt), 2026-12-29: the
//   dedication, Part I section 1, and Part II sections 16, 18, 19, 20 and 22, word for word.
// - Blaise Pascal, Pensées, translated by W. F. Trotter (1910). Public domain. Checked against the Project Gutenberg
//   plain text, ebook #18269 (https://www.gutenberg.org/cache/epub/18269/pg18269.txt), 2026-12-29: fragment 72 ("Man's
//   disproportion") and fragments 205, 206, 347 and 348, word for word.
// In the two quoted texts any words left out inside a passage are marked "…"; footnote numbers are dropped, and the
// plain text's "--" and straight quotes are set as dashes and curly quotes. Passages are sized like the other recitations
// (recitations.ts): a few sentences, never more than about 700 characters.

export const TRIO_WORKS = Object.freeze([
  Object.freeze({
    id: "library",
    title: "The Universal Library",
    author: "Kurd Lasswitz",
    source: "Kurd Laßwitz, Die Universalbibliothek (1904): rendered in English for this game from the German original",
    passages: Object.freeze([
      "“Do sit down at last, Max,” said Professor Wallhausen. “There is honestly nothing for your magazine among my papers. What may I pour you, wine or beer?” … “But it’s no use,” said Max Burkel, “you will have to write me something all the same.” “Just now I truly know of nothing. Such a dreadful amount of superfluous stuff is written already, and printed too, more’s the pity.”",
      "“I am surprised,” began the lady of the house, “that you still have anything new to print at all. I should have thought that by now you must have tried nearly everything you can put together out of your few letters.” “That is true enough, Frau Professor; one would think so. But the human mind is inexhaustible.” “In repetitions, you mean.” “Thank God, yes!” laughed Burkel. “But in new things too.”",
      "“And yet,” remarked the professor, “everything that can ever be given to mankind, in history lived through, in scientific knowledge, in poetic power, in the teachings of wisdom, can be set down in letters, at least so far as it can be said in language. … But the number of possible combinations of given letters is limited. So all literature that is possible at all must be able to be laid down in a finite number of volumes.”",
      "“Let us keep to the capital and small letters of the Latin alphabet,” said Burkel, “the usual marks of punctuation, the figures, and, not to forget it, the space. … Then I reckon we shall need no more than about a hundred different signs to express in writing everything that can be thought.” “And how thick shall we make a volume?” “Five hundred pages; say forty lines to a page and fifty letters to a line. That gives… well, you had better work it out.” “A million,” said the professor.",
      "“So if one sets our hundred signs together, each repeated as often as one likes, in any order whatever, until they fill a volume of a million letters, one will get some piece of writing. And if one thinks of every arrangement that can be made in this purely mechanical way, one has exactly all the works that have ever been written, or ever can be written in time to come.”",
      "Burkel clapped his friend hard on the shoulder. “I shall subscribe to this Universal Library! Then I have every future volume of my magazine ready for the press, and need never chase a contributor again. The author shut out of the business! The writer replaced by the combining machine!” “What?” cried the lady of the house. “Everything is in it? All of Goethe? The Bible?” “And with every variant reading that no one has thought of yet.”",
      "“There is a snag,” the professor began, leaning back in his chair and following the smoke of his cigar. “It might seem that the search would be made easier because the library must also contain its own catalogue —” “Well, then —” “Yes, but how will you find it? And if you did find one, you would be no further on: for it holds not only the right titles and shelf marks, but every possible wrong one as well.”",
      "“Take the first volume of our library. The first page is empty, and the second, and so on through all five hundred. It is the volume in which the space is repeated a million times.” “At least there can be no nonsense in it,” put in Frau Wallhausen. “A comfort! The second volume, empty too, all empty, except that on the last page, at the very bottom, in the millionth place, stands one shy letter a.” … “One volume has nothing but full stops in it, and one nothing but question marks.”",
      "“But the worst comes once you have found a volume that seems sensible. You want to look something up in Faust, say, and you really do hit on the volume with the right beginning. And when you have read a little way it goes on: ‘Fiddle-faddle, nothing there!’ or simply ‘aaaaa’. … For our library holds not only everything that is right, but everything that is wrong as well.”",
      "“It is simply a one with two million noughts.” “Then write it out,” said his wife. “I shall take good care not to. I should have to write for at least two weeks, day and night without a pause; in print the number would run to some four kilometres.” … “If our librarian raced along the row of volumes at the speed of light, he would need two years to pass a single trillion of them. And to pack the whole library away, we should have to take all of space out to the farthest nebulae we can see, so many times over that even that number would have only some sixty noughts fewer than ours.”",
      "“Not in the Universal Library must we search,” said the professor, “but make the volume we need ourselves, in steady, earnest, honest work.” “Chance plays, reason creates,” cried Burkel. “And so tomorrow you will write down what you played at today, and I shall take my article with me after all.” “That favour I can do you,” laughed Wallhausen. “But I tell you now: your readers will think it comes out of one of the superfluous volumes.”",
    ]),
  }),
  Object.freeze({
    id: "flatland",
    title: "Flatland",
    author: "Edwin A. Abbott",
    source: "Edwin A. Abbott, Flatland: A Romance of Many Dimensions (1884)",
    passages: Object.freeze([
      "To The Inhabitants of SPACE IN GENERAL And H. C. IN PARTICULAR This Work is Dedicated By a Humble Native of Flatland In the Hope that Even as he was Initiated into the Mysteries Of THREE Dimensions Having been previously conversant With ONLY TWO So the Citizens of that Celestial Region May aspire yet higher and higher To the Secrets of FOUR FIVE OR EVEN SIX Dimensions Thereby contributing To the Enlargement of THE IMAGINATION And the possible Development Of that most rare and excellent Gift of MODESTY Among the Superior Races Of SOLID HUMANITY",
      "I call our world Flatland, not because we call it so, but to make its nature clearer to you, my happy readers, who are privileged to live in Space.",
      "Imagine a vast sheet of paper on which straight Lines, Triangles, Squares, Pentagons, Hexagons, and other figures, instead of remaining fixed in their places, move freely about, on or in the surface, but without the power of rising above or sinking below it, very much like shadows—only hard and with luminous edges—and you will then have a pretty correct notion of my country and countrymen. Alas, a few years ago, I should have said “my universe”: but now my mind has been opened to higher views of things.",
      "In such a country, you will perceive at once that it is impossible that there should be anything of what you call a “solid” kind; but I dare say you will suppose that we could at least distinguish by sight the Triangles, Squares, and other figures, moving about as I have described them. On the contrary, we could see nothing of the kind, not at least so as to distinguish one figure from another. Nothing was visible, nor could be visible, to us, except Straight Lines; and the necessity of this I will speedily demonstrate.",
      "Place a penny on the middle of one of your tables in Space; and leaning over it, look down upon it. It will appear a circle. But now, drawing back to the edge of the table, gradually lower your eye (thus bringing yourself more and more into the condition of the inhabitants of Flatland), and you will find the penny becoming more and more oval to your view, and at last when you have placed your eye exactly on the edge of the table (so that you are, as it were, actually a Flatlander) the penny will then have ceased to appear oval at all, and will have become, so far as you can see, a straight line.",
      "I am not a plane Figure, but a Solid. You call me a Circle; but in reality I am not a Circle, but an infinite number of Circles, of size varying from a Point to a Circle of thirteen inches in diameter, one placed on the top of the other. When I cut through your plane as I am now doing, I make in your plane a section which you, very rightly, call a Circle.",
      "An unspeakable horror seized me. There was a darkness; then a dizzy, sickening sensation of sight that was not like seeing; I saw a Line that was no Line; Space that was not Space: I was myself, and not myself. When I could find voice, I shrieked aloud in agony, “Either this is madness or it is Hell.” “It is neither,” calmly replied the voice of the Sphere, “it is Knowledge; it is Three Dimensions: open your eye once again and try to look steadily.”",
      "Awestruck at the sight of the mysteries of the earth, thus unveiled before my unworthy eye, I said to my Companion, “Behold, I am become as a God. For the wise men in our country say that to see all things, or as they express it, OMNIVIDENCE, is the attribute of God alone.” There was something of scorn in the voice of my Teacher as he made answer: “Is it so indeed? Then the very pick-pockets and cut-throats of my country are to be worshipped by your wise men as being Gods: for there is not one of them that does not see as much as you see now. But trust me, your wise men are wrong.”",
      "“It fills all Space,” continued the little soliloquizing Creature, “and what It fills, It is. What It thinks, that It utters; and what It utters, that It hears; and It itself is Thinker, Utterer, Hearer, Thought, Word, Audition; it is the One, and yet the All in All. Ah, the happiness ah, the happiness of Being!”",
      "Prometheus up in Spaceland was bound for bringing down fire for mortals, but I—poor Flatland Prometheus—lie here in prison for bringing down nothing to my countrymen. Yet I exist in the hope that these memoirs, in some manner, I know not how, may find their way to the minds of humanity in Some Dimension, and may stir up a race of rebels who shall refuse to be confined to limited Dimensionality.",
    ]),
  }),
  Object.freeze({
    id: "pascal",
    title: "The Two Infinities",
    author: "Blaise Pascal",
    source: "Blaise Pascal, Pensées, fragments 72, 205, 206, 347 and 348, trans. W. F. Trotter (1910)",
    passages: Object.freeze([
      "Let man then contemplate the whole of nature in her full and grand majesty, and turn his vision from the low objects which surround him. Let him gaze on that brilliant light, set like an eternal lamp to illumine the universe; let the earth appear to him a point in comparison with the vast circle described by the sun; and let him wonder at the fact that this vast circle is itself but a very fine point in comparison with that described by the stars in their revolution round the firmament.",
      "The whole visible world is only an imperceptible atom in the ample bosom of nature. No idea approaches it. We may enlarge our conceptions beyond all imaginable space; we only produce atoms in comparison with the reality of things. It is an infinite sphere, the centre of which is everywhere, the circumference nowhere.",
      "Returning to himself, let man consider what he is in comparison with all existence; let him regard himself as lost in this remote corner of nature; and from the little cell in which he finds himself lodged, I mean the universe, let him estimate at their true value the earth, kingdoms, cities, and himself. What is a man in the Infinite?",
      "But to show him another prodigy equally astonishing, let him examine the most delicate things he knows. Let a mite be given him, with its minute body and parts incomparably more minute, limbs with their joints, veins in the limbs, blood in the veins, humours in the blood, drops in the humours, vapours in the drops. … Perhaps he will think that here is the smallest point in nature. I will let him see therein a new abyss.",
      "Let him see therein an infinity of universes, each of which has its firmament, its planets, its earth, in the same proportion as in the visible world; in each earth animals, and in the last mites, in which he will find again all that the first had, finding still in these others the same thing without end and without cessation. Let him lose himself in wonders as amazing in their littleness as the others in their vastness.",
      "He who regards himself in this light will be afraid of himself, and observing himself sustained in the body given him by nature between those two abysses of the Infinite and Nothing, will tremble at the sight of these marvels; and I think that, as his curiosity changes into admiration, he will be more disposed to contemplate them in silence than to examine them with presumption.",
      "For in fact what is man in nature? A Nothing in comparison with the Infinite, an All in comparison with the Nothing, a mean between nothing and everything. Since he is infinitely removed from comprehending the extremes, the end of things and their beginning are hopelessly hidden from him in an impenetrable secret, he is equally incapable of seeing the Nothing from which he was made, and the Infinite in which he is swallowed up.",
      "This is our true state; this is what makes us incapable of certain knowledge and of absolute ignorance. We sail within a vast sphere, ever drifting in uncertainty, driven from end to end. When we think to attach ourselves to any point and to fasten to it, it wavers and leaves us; and if we follow it, it eludes our grasp, slips past us, and vanishes for ever. Nothing stays for us.",
      "When I consider the short duration of my life, swallowed up in the eternity before and after, the little space which I fill, and even can see, engulfed in the infinite immensity of spaces of which I am ignorant, and which know me not, I am frightened, and am astonished at being here rather than there; for there is no reason why here rather than there, why now rather than then.",
      "The eternal silence of these infinite spaces frightens me.",
      "Man is but a reed, the most feeble thing in nature; but he is a thinking reed. The entire universe need not arm itself to crush him. A vapour, a drop of water suffices to kill him. But, if the universe were to crush him, man would still be more noble than that which killed him, because he knows that he dies and the advantage which the universe has over him; the universe knows nothing of this.",
      "It is not from space that I must seek my dignity, but from the government of my thought. I shall have no more if I possess worlds. By space the universe encompasses and swallows me up like an atom; by thought I comprehend the world.",
    ]),
  }),
]);
// The exchange that follows Flatland's eighth passage (Part II, §18, the Project Gutenberg edition), as the book sets it.
// Spoken in the scene Omnividence (scenes.ts "trio-behold"), where no speaker is named: there the prefixes are dropped and
// one sentence, the Sphere's "I do not know...", is left out (Tim, 2026-12-29).
export const FLATLAND_BEHOLD_CONTINUATION = Object.freeze([
  "I. Then is omnividence the attribute of others besides Gods?",
  "SPHERE. I do not know. But, if a pick-pocket or a cut-throat of our country can see everything that is in your country, surely that is no reason why the pick-pocket or cut-throat should be accepted by you as a God. This omnividence, as you call it--it is not a common word in Spaceland--does it make you more just, more merciful, less selfish, more loving? Not in the least. Then how does it make you more divine?",
]);
