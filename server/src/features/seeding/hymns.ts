/**
 * Public-domain hymns with simple chord charts.
 *
 * Every text here was published before 1929 and is in the public domain in the
 * United States. The chord charts are this project's own lead-sheet shorthand,
 * using the same inline [Chord] notation as the editor demo.
 */
import { db } from "../../infrastructure/database/db";

export interface Hymn {
  title: string;
  artist: string;
  key: string;
  content: string;
}

export const HYMNS: Hymn[] = [
  {
    title: "Amazing Grace",
    artist: "John Newton",
    key: "G",
    content: `[Verse 1]
[G]Amazing grace, how [G7]sweet the [C]sound
That [G]saved a wretch like [D]me
I [G]once was lost, but [G7]now am [C]found
Was [G]blind but [D]now I [G]see

[Verse 2]
'Twas [G]grace that taught my [G7]heart to [C]fear
And [G]grace my fears re[D]lieved
How [G]precious did that [G7]grace ap[C]pear
The [G]hour I [D]first be[G]lieved

[Verse 3]
Through [G]many dangers, [G7]toils and [C]snares
I [G]have already [D]come
'Tis [G]grace hath brought me [G7]safe thus [C]far
And [G]grace will [D]lead me [G]home

[Verse 4]
When [G]we've been there ten [G7]thousand [C]years
Bright [G]shining as the [D]sun
We've [G]no less days to [G7]sing God's [C]praise
Than [G]when we'd [D]first be[G]gun`,
  },
  {
    title: "Holy, Holy, Holy",
    artist: "Reginald Heber",
    key: "D",
    content: `[Verse 1]
[D]Holy, holy, holy! [Bm]Lord God Al[G]migh[D]ty!
[D]Early in the morning our [A]song shall rise to [D]Thee
[D]Holy, holy, holy! [Bm]Merciful and [G]migh[D]ty!
[G]God in three [D]persons, [A]blessed [D]Trinity!

[Verse 2]
[D]Holy, holy, holy! All the [Bm]saints a[G]dore [D]Thee
[D]Casting down their golden crowns a[A]round the glassy [D]sea
[D]Cherubim and seraphim [Bm]falling down be[G]fore [D]Thee
[G]Which wert, and [D]art, and [A]evermore shalt [D]be

[Verse 3]
[D]Holy, holy, holy! Though the [Bm]darkness [G]hide [D]Thee
[D]Though the eye of sinful man Thy [A]glory may not [D]see
[D]Only Thou art holy; there is [Bm]none beside [G]Thee
[G]Perfect in [D]power, in [A]love, and [D]purity

[Verse 4]
[D]Holy, holy, holy! [Bm]Lord God Al[G]migh[D]ty!
[D]All Thy works shall praise Thy name, in [A]earth, and sky, and [D]sea
[D]Holy, holy, holy! [Bm]Merciful and [G]migh[D]ty!
[G]God in three [D]persons, [A]blessed [D]Trinity!`,
  },
  {
    title: "It Is Well with My Soul",
    artist: "Horatio G. Spafford",
    key: "G",
    content: `[Verse 1]
When [G]peace like a [C]river at[G]tendeth my way
When [Em]sorrows like [D]sea billows roll
What[G]ever my [C]lot Thou hast [G]taught me to say
It is [Em]well, it is [D]well with my [G]soul

[Chorus]
It is [G]well with my [C]soul
It is [G]well, it is [D]well with my [G]soul

[Verse 2]
Though [G]Satan should [C]buffet, though [G]trials should come
Let this [Em]blest assurance con[D]trol
That [G]Christ hath re[C]garded my [G]helpless estate
And hath [Em]shed His own [D]blood for my [G]soul

[Chorus]
It is [G]well with my [C]soul
It is [G]well, it is [D]well with my [G]soul

[Verse 3]
My [G]sin, oh, the [C]bliss of this [G]glorious thought
My [Em]sin, not in part but the [D]whole
Is [G]nailed to the [C]cross, and I [G]bear it no more
Praise the [Em]Lord, praise the [D]Lord, O my [G]soul

[Chorus]
It is [G]well with my [C]soul
It is [G]well, it is [D]well with my [G]soul`,
  },
  {
    title: "Blessed Assurance",
    artist: "Fanny J. Crosby",
    key: "G",
    content: `[Verse 1]
[G]Blessed as[C]surance, [G]Jesus is [D]mine
Oh, what a [G]foretaste of [D]glory di[G]vine
[G]Heir of sal[C]vation, [G]purchase of [D]God
Born of His [G]Spirit, [D]washed in His [G]blood

[Chorus]
[C]This is my story, [G]this is my song
[D]Praising my Savior [G]all the day long
[C]This is my story, [G]this is my song
[D]Praising my Savior [G]all the day long

[Verse 2]
[G]Perfect sub[C]mission, [G]perfect de[D]light
Visions of [G]rapture now [D]burst on my [G]sight
[G]Angels de[C]scending [G]bring from a[D]bove
Echoes of [G]mercy, [D]whispers of [G]love

[Chorus]
[C]This is my story, [G]this is my song
[D]Praising my Savior [G]all the day long
[C]This is my story, [G]this is my song
[D]Praising my Savior [G]all the day long

[Verse 3]
[G]Perfect sub[C]mission, [G]all is at [D]rest
I in my [G]Savior am [D]happy and [G]blest
[G]Watching and [C]waiting, [G]looking a[D]bove
Filled with His [G]goodness, [D]lost in His [G]love`,
  },
  {
    title: "Come Thou Fount of Every Blessing",
    artist: "Robert Robinson",
    key: "D",
    content: `[Verse 1]
[D]Come Thou Fount of [A]every [D]blessing
[D]Tune my heart to [A]sing Thy [D]grace
[D]Streams of mercy, [A]never [D]ceasing
[G]Call for songs of [A]loudest [D]praise
[D]Teach me some me[A]lodic [D]sonnet
[G]Sung by flaming [D]tongues a[A]bove
[D]Praise the mount! I'm [A]fixed up[D]on it
[G]Mount of Thy re[A]deeming [D]love

[Verse 2]
[D]Here I raise my [A]Ebene[D]zer
[D]Hither by Thy [A]help I'm [D]come
[D]And I hope, by [A]Thy good [D]pleasure
[G]Safely to ar[A]rive at [D]home
[D]Jesus sought me [A]when a [D]stranger
[G]Wandering from the [D]fold of [A]God
[D]He, to rescue [A]me from [D]danger
[G]Interposed His [A]precious [D]blood

[Verse 3]
[D]Oh, to grace how [A]great a [D]debtor
[D]Daily I'm con[A]strained to [D]be
[D]Let Thy goodness, [A]like a [D]fetter
[G]Bind my wandering [A]heart to [D]Thee
[D]Prone to wander, [A]Lord, I [D]feel it
[G]Prone to leave the [D]God I [A]love
[D]Here's my heart, oh, [A]take and [D]seal it
[G]Seal it for Thy [A]courts a[D]bove`,
  },
  {
    title: "Be Thou My Vision",
    artist: "Traditional Irish hymn",
    key: "D",
    content: `[Verse 1]
[D]Be Thou my [G]vision, O [D]Lord of my heart
[D]Naught be all [A]else to me, [D]save that Thou art
[D]Thou my best [G]thought, by [D]day or by night
[G]Waking or [D]sleeping, Thy [A]presence my [D]light

[Verse 2]
[D]Be Thou my [G]wisdom, and [D]Thou my true word
[D]I ever [A]with Thee and [D]Thou with me, Lord
[D]Thou my great [G]Father, and [D]I Thy true son
[G]Thou in me [D]dwelling, and [A]I with Thee [D]one

[Verse 3]
[D]Riches I [G]heed not, nor [D]man's empty praise
[D]Thou mine in[A]heritance, [D]now and always
[D]Thou and Thou [G]only, first [D]in my heart
[G]High King of [D]heaven, my [A]treasure Thou [D]art

[Verse 4]
[D]High King of [G]heaven, my [D]victory won
[D]May I reach [A]heaven's joys, O [D]bright heaven's Sun
[D]Heart of my [G]own heart, what[D]ever befall
[G]Still be my [D]vision, O [A]Ruler of [D]all`,
  },
  {
    title: "My Hope Is Built (The Solid Rock)",
    artist: "Edward Mote",
    key: "G",
    content: `[Verse 1]
[G]My hope is [C]built on [G]nothing less
Than [D]Jesus' blood and [G]righteousness
I [G]dare not [C]trust the [G]sweetest frame
But [D]wholly lean on [G]Jesus' name

[Chorus]
[G]On Christ the solid [C]rock I [G]stand
All other ground is [D]sinking [G]sand
[G]On Christ the solid [C]rock I [G]stand
All other [D]ground is sinking [G]sand

[Verse 2]
[G]When darkness [C]veils His [G]lovely face
I [D]rest on His un[G]changing grace
In [G]every [C]high and [G]stormy gale
My [D]anchor holds with[G]in the veil

[Chorus]
[G]On Christ the solid [C]rock I [G]stand
All other ground is [D]sinking [G]sand
[G]On Christ the solid [C]rock I [G]stand
All other [D]ground is sinking [G]sand

[Verse 3]
[G]His oath, His [C]covenant, [G]His blood
Support [D]me in the whelming [G]flood
When [G]all around my [C]soul gives [G]way
He [D]then is all my [G]hope and stay

[Chorus]
[G]On Christ the solid [C]rock I [G]stand
All other ground is [D]sinking [G]sand
[G]On Christ the solid [C]rock I [G]stand
All other [D]ground is sinking [G]sand`,
  },
  {
    title: "To God Be the Glory",
    artist: "Fanny J. Crosby",
    key: "G",
    content: `[Verse 1]
[G]To God be the [C]glory, [G]great things He hath [D]done
So [G]loved He the [C]world that He [G]gave us His [D]Son
Who [G]yielded His [C]life an a[G]tonement for [Em]sin
And [G]opened the [C]life-gate that [D]all may come [G]in

[Chorus]
[G]Praise the Lord, [C]praise the Lord
Let the [G]earth hear His voice
[D]Praise the Lord, [G]praise the Lord
Let the [C]people re[D]joice
Oh, [G]come to the [C]Father through [G]Jesus the [Em]Son
And [G]give Him the [C]glory, great [D]things He hath [G]done

[Verse 2]
[G]O perfect re[C]demption, the [G]purchase of [D]blood
To [G]every be[C]liever the [G]promise of [D]God
The [G]vilest of[C]fender who [G]truly be[Em]lieves
That [G]moment from [C]Jesus a [D]pardon re[G]ceives

[Chorus]
[G]Praise the Lord, [C]praise the Lord
Let the [G]earth hear His voice
[D]Praise the Lord, [G]praise the Lord
Let the [C]people re[D]joice
Oh, [G]come to the [C]Father through [G]Jesus the [Em]Son
And [G]give Him the [C]glory, great [D]things He hath [G]done

[Verse 3]
[G]Great things He hath [C]taught us, great [G]things He hath [D]done
And [G]great our re[C]joicing through [G]Jesus the [D]Son
But [G]purer, and [C]higher, and [G]greater will [Em]be
Our [G]wonder, our [C]transport, when [D]Jesus we [G]see

[Chorus]
[G]Praise the Lord, [C]praise the Lord
Let the [G]earth hear His voice
[D]Praise the Lord, [G]praise the Lord
Let the [C]people re[D]joice
Oh, [G]come to the [C]Father through [G]Jesus the [Em]Son
And [G]give Him the [C]glory, great [D]things He hath [G]done`,
  },
  {
    title: "Nothing but the Blood",
    artist: "Robert Lowry",
    key: "G",
    content: `[Verse 1]
[G]What can wash away my [D]sin?
Nothing but the [G]blood of Jesus
[G]What can make me [G7]whole a[C]gain?
Nothing but the [D]blood of [G]Jesus

[Chorus]
[G]Oh, precious is the [C]flow
That [D]makes me white as [G]snow
No [G7]other fount I [C]know
Nothing but the [G]blood of [D]Jesus [G]

[Verse 2]
[G]For my pardon [D]this I see
Nothing but the [G]blood of Jesus
[G]For my cleansing [G7]this my [C]plea
Nothing but the [D]blood of [G]Jesus

[Chorus]
[G]Oh, precious is the [C]flow
That [D]makes me white as [G]snow
No [G7]other fount I [C]know
Nothing but the [G]blood of [D]Jesus [G]

[Verse 3]
[G]Nothing can for [D]sin atone
Nothing but the [G]blood of Jesus
[G]Naught of good that [G7]I have [C]done
Nothing but the [D]blood of [G]Jesus

[Chorus]
[G]Oh, precious is the [C]flow
That [D]makes me white as [G]snow
No [G7]other fount I [C]know
Nothing but the [G]blood of [D]Jesus [G]`,
  },
  {
    title: "What a Friend We Have in Jesus",
    artist: "Joseph M. Scriven",
    key: "G",
    content: `[Verse 1]
[G]What a Friend we have in [C]Jesus
All our [G]sins and griefs to [D]bear
What a [G]privilege to [C]carry
Every[G]thing to [D]God in [G]prayer

[Verse 2]
[G]Have we trials and temp[C]tations?
Is there [G]trouble anywhere?
We should [G]never be dis[C]couraged
Take it [G]to the [D]Lord in [G]prayer

[Verse 3]
[G]Can we find a friend so [C]faithful
Who will [G]all our sorrows [D]share?
Jesus [G]knows our every [C]weakness
Take it [G]to the [D]Lord in [G]prayer

[Verse 4]
[G]Are we weak and heavy[C]laden
Cumbered [G]with a load of [D]care?
Precious [G]Savior, still our [C]refuge
Take it [G]to the [D]Lord in [G]prayer`,
  },
  {
    title: "Joyful, Joyful, We Adore Thee",
    artist: "Henry van Dyke",
    key: "G",
    content: `[Verse 1]
[G]Joyful, joyful, we a[D]dore Thee
[G]God of glory, [D]Lord of [G]love
[G]Hearts unfold like [C]flowers before Thee
[G]Opening to the [D]sun a[G]bove
[G]Melt the clouds of [D]sin and sadness
[G]Drive the dark of [D]doubt a[G]way
[G]Giver of im[C]mortal gladness
[G]Fill us with the [D]light of [G]day

[Verse 2]
[G]All Thy works with [D]joy surround Thee
[G]Earth and heaven re[D]flect Thy [G]rays
[G]Stars and angels [C]sing around Thee
[G]Center of un[D]broken [G]praise
[G]Field and forest, [D]vale and mountain
[G]Flowery meadow, [D]flashing [G]sea
[G]Chanting bird and [C]flowing fountain
[G]Call us to re[D]joice in [G]Thee`,
  },
  {
    title: "Praise God from Whom All Blessings Flow",
    artist: "Thomas Ken",
    key: "G",
    content: `[Verse]
[G]Praise God, from [C]whom all [G]blessings [D]flow
[G]Praise Him, all [C]creatures [G]here be[D]low
[G]Praise Him a[C]bove, ye [G]heavenly [Em]host
[G]Praise Father, [C]Son, and [G]Holy [D]Ghost [G]`,
  },
];

/** Inserts any hymn whose title is not already in the library. */
export async function seedHymns(): Promise<number> {
  const now = new Date().toISOString();
  return db.transaction(async (client) => {
    let added = 0;
    for (const hymn of HYMNS) {
      const exists = await client.query(
        "SELECT 1 FROM songs WHERE title = $1",
        [hymn.title],
      );
      if (exists.rowCount !== 0) continue;
      await client.query(
        `INSERT INTO songs
           (title, artist, original_key, content, original, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [hymn.title, hymn.artist, hymn.key, hymn.content, hymn.content, now, now],
      );
      added += 1;
    }
    return added;
  });
}
