// The Infinite Trio (2026-12-29): the three texts the floating crystals recite (infinite-trio.ts), each split into
// passages that are recited in order, one a meeting. Data only.
//
// Sources and the public domain:
// - "The Universal Library" ("Die Universalbibliothek"), Kurd Lasswitz. The German original is in the public domain
//   (Lasswitz died in 1910). The English below is a fresh translation written for this game; it does not use or follow
//   any published English translation (the 1958 translation is not public domain). It is abridged to the story's
//   argument and its frame, in the story's order. NOT YET CHECKED against the German: no edition of the story could be
//   reached when this was written (de.wikisource.org does not host it; its author page, Kurd_Laßwitz, lists no such
//   work). It was rendered from knowledge of the original, and its frame (Burkel's visit, the closing exchange) still
//   wants checking against a German edition.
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
    source: "Kurd Lasswitz, Die Universalbibliothek (1904): rendered in English for this game from the German original",
    passages: Object.freeze([
      "Max Burkel had come to ask the professor for something for his magazine, something new. Wallhausen filled his pipe and said that he was sorry for him. “Nothing new can be written any more,” he said. “Not because the writers are tired. Because all of it is already there, in principle. I can show you where.”",
      "“What is a book?” said Wallhausen. “Signs set one after another. Take a hundred of them: the small letters and the capitals, the marks of punctuation, the ten figures, and the empty space that stands between two words. With these you can write down whatever can be said at all, in any language that is written in our letters.”",
      "“Now let every volume be the same. Five hundred pages; forty lines to a page; fifty places to a line. That is a million places in a volume, and in every place may stand any one of the hundred signs. Fill the places in every way they can be filled, a volume for each way, and none twice. That is the Universal Library.”",
      "“Everything is in it. Every book that has been written and every one that will be. Every issue of your magazine, Burkel, to the end of time, down to the last notice on the last page. The history of every year to come, told truly; and told falsely beside it, in every way it can be told falsely.”",
      "“And most of it is nothing. One volume is the letter a, a million times. In another every place is empty but for one comma on the three hundredth page. Volume after volume of signs that mean nothing in any tongue. Here and there among them a line of sense, and then the noise again.”",
      "“How many volumes? A hundred choices for the first place, a hundred for the second, and so on through a million places: a hundred multiplied by itself a million times. Written out, that is a one with two million noughts behind it.” “A large library,” said Burkel. “Only to write the number down,” said the professor, “would take two whole volumes of it.”",
      "“Give each volume a couple of centimetres of shelf. Fill all the space our best telescopes can reach, every star and all the dark between them, solid with books. You will not have housed a part of the library that a figure could name. A ray of light would not run along its shelves in any time we can count.”",
      "“But then my article is in there,” said Burkel. “Finished. I need only take it down.” “It is. And next to it stands the same article with one letter wrong, and next to that one with two letters wrong, and so on, more of them than there are grains of sand. How would you know which one is yours?”",
      "“There is a catalogue, of course. The library holds its own catalogue, whole and correct. It also holds every false catalogue, each one exactly as convincing as the true one. To find the right catalogue you would need a catalogue of the catalogues; and that, too, is on the shelves, in all its wrong editions.”",
      "“Then it is all there and it is no use to anyone,” said Burkel. “It is all there,” said Wallhausen, “and to find one true line in it you must know that line already. The library gives nothing to anyone who does not bring it. Whatever we find there, we have to have written first.”",
      "Burkel stood up and took his hat. “Then I shall write my piece myself,” he said, “and it will be this one: a conversation about a library.” “It is in there already,” said the professor, smiling. “But you will be the first to find it.”",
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
      "Awestruck at the sight of the mysteries of the earth, thus unveiled before my unworthy eye, I said to my Companion, “Behold, I am become as a God. For the wise men in our country say that to see all things, or as they express it, OMNIVIDENCE, is the attribute of God alone.” There was something of scorn in the voice of my Teacher as he made answer: “Is it so indeed? … But trust me, your wise men are wrong.”",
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
