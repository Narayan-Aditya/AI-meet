"""
Hinglish normalization for live transcripts.

The live feed must always read as Roman-script Hinglish regardless of whether the
speaker used Hindi, English, or code-mixed both in a single sentence. Whisper is
run in Hindi mode (see transcriber.py), which returns Devanagari for Hindi speech
and usually leaves English words in Latin. Everything is funnelled through
`to_hinglish` here so there is exactly one implementation of that rule.
"""

import re
import unicodedata

DEVANAGARI = r'[ऀ-ॿ]'

# Scripts Whisper hallucinates on silence or room noise. Hindi and English are the
# only scripts this app expects, so anything here means the segment is garbage.
FOREIGN_SCRIPTS = re.compile(r'[؀-ۿЀ-ӿ一-鿿֐-׿]')

# Whisper emits these on near-silence. They are not speech.
HALLUCINATION_PHRASES = {
    "thank you", "thank you very much", "thank you so much",
    "thank you for watching", "thanks for watching", "please subscribe",
    "subtitles by", "subtitles by the amara.org community",
    "let's get started", "you", "bye", "okay", "oh",
}

# Words the letter-by-letter rules below cannot get right on their own:
# irregular spellings, schwa deletion, and English loanwords that Whisper
# returns in Devanagari. Checked before falling back to the rules.
WORD_MAP = {
    # Pronouns, common verbs, everyday vocabulary
    'यह': 'yeh', 'ये': 'ye', 'वो': 'vo', 'भी': 'bhi', 'सही': 'sahi', 'है': 'hai',
    'भाई': 'bhai', 'क्या': 'kya', 'तो': 'to', 'इस': 'is', 'आज': 'aaj', 'की': 'ki',
    'हम': 'hum', 'आप': 'aap', 'कैसे': 'kaise', 'सब': 'sab', 'ठीक': 'theek',
    'काम': 'kaam', 'रहे': 'rahe', 'सुनो': 'suno', 'बोलो': 'bolo', 'अच्छा': 'achha',
    'धन्यवाद': 'dhanyavaad', 'शुक्रिया': 'shukriya', 'हाँ': 'haan', 'नहीं': 'nahi',
    'चलो': 'chalo', 'बात': 'baat', 'सर': 'sir', 'मैडम': 'madam', 'नाम': 'naam',
    'मेरा': 'mera', 'आदित्य': 'Aditya', 'लेकिन': 'lekin', 'क्योंकि': 'kyunki', 'अभी': 'abhi',
    'फिर': 'phir', 'बहुत': 'bahut', 'थोड़ा': 'thoda', 'ज्यादा': 'zyada',
    'कल': 'kal', 'परसों': 'parson', 'समय': 'samay', 'दिन': 'din', 'हफ्ते': 'hafte',
    'महीने': 'mahine', 'साल': 'saal', 'पहले': 'pehle', 'बाद': 'baad',
    'साथ': 'saath', 'लिए': 'liye', 'करना': 'karna', 'करते': 'karte',
    'करेंगे': 'karenge', 'करूंगा': 'karunga', 'हो': 'ho', 'था': 'tha', 'थी': 'thi',
    'थे': 'the', 'हैं': 'hain', 'गया': 'gaya', 'गई': 'gayi', 'रहा': 'raha',
    'रही': 'rahi', 'देखो': 'dekho', 'समझ': 'samajh', 'मुझे': 'mujhe',
    'तुम': 'tum', 'कोई': 'koi', 'कुछ': 'kuch', 'सकते': 'sakte', 'सकता': 'sakta',
    'चाहिए': 'chahiye', 'जरूरी': 'zaroori', 'मतलब': 'matlab', 'वाला': 'wala',
    'वाली': 'wali', 'अगर': 'agar', 'तब': 'tab', 'जब': 'jab', 'कब': 'kab',
    'कहाँ': 'kahan', 'कौन': 'kaun', 'कितना': 'kitna', 'ऐसा': 'aisa',
    'पूरा': 'poora', 'नया': 'naya', 'पुराना': 'purana', 'अच्छे': 'achhe',
    'जल्दी': 'jaldi', 'देर': 'der', 'शुरू': 'shuru', 'खत्म': 'khatam',

    # Schwa deletion: the rules produce "lagata", Hinglish convention is "lagta".
    # This needs a lexicon, not a rule, so the frequent cases are listed.
    'लगता': 'lagta', 'लगती': 'lagti', 'लगते': 'lagte', 'बड़ा': 'bada',
    'बड़े': 'bade', 'छोटा': 'chota', 'रखना': 'rakhna', 'बनता': 'banta',

    # Postpositions. The generic matra rule renders 'ा' as "aa", so का would
    # become "kaa"; these are far too frequent to read wrong.
    'का': 'ka', 'के': 'ke', 'को': 'ko', 'में': 'mein', 'से': 'se', 'पर': 'par',
    'तक': 'tak', 'और': 'aur', 'या': 'ya', 'ना': 'na', 'हमें': 'hamein',
    'उन्हें': 'unhein', 'इन्हें': 'inhein', 'मेरी': 'meri', 'मेरे': 'mere',
    'आपका': 'aapka', 'आपको': 'aapko', 'हमारा': 'hamara', 'अपना': 'apna',

    # English loanwords Whisper returns in Devanagari. Mapped back to their real
    # English spelling rather than transliterated ("project", not "projekt").
    'प्रोजेक्ट': 'project', 'टीम': 'team', 'अपडेट': 'update', 'रिपोर्ट': 'report',
    'क्लाइंट': 'client', 'डिजाइन': 'design', 'टेस्ट': 'test', 'सर्वर': 'server',
    'डेटा': 'data', 'फीचर': 'feature', 'लॉन्च': 'launch', 'कॉल': 'call',
    'ईमेल': 'email', 'प्लान': 'plan', 'इशू': 'issue', 'फिक्स': 'fix',
    'डिप्लॉय': 'deploy', 'रिलीज': 'release', 'बग': 'bug', 'कोड': 'code',
    'मीटिंग': 'meeting', 'स्टार्ट': 'start', 'स्टेटस': 'status', 'ऑन': 'on',
}

CONSONANTS = {
    'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ng',
    'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'ny',
    'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
    'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
    'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
    'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v',
    'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h',
    'ड़': 'r', 'ढ़': 'rh', 'क़': 'q', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'z', 'फ़': 'f',
}

VOWELS = {
    'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ऋ': 'ri',
    'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o',
}

# The virama is deliberately absent: it is handled by its own branch below so
# conjuncts can be detected. Listing it here would shadow that branch.
MATRAS = {
    'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'ृ': 'ri',
    'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au',
    'ं': 'n', 'ँ': 'n', 'ः': 'h', 'ॉ': 'o', 'ॅ': 'e',
}

VIRAMA = '्'

# A semivowel closing a conjunct keeps its inherent vowel (aditya, satya, kavya)
# where a stop drops it (वक्त -> "vakt").
SEMIVOWELS = {'य', 'र', 'व', 'ल'}


def _transliterate_word(word: str) -> str:
    """Letter-by-letter fallback for words absent from WORD_MAP."""
    out = []
    i = 0
    n = len(word)
    after_virama = False

    while i < n:
        ch = word[i]
        was_after_virama = after_virama
        after_virama = False

        if ch in VOWELS:
            out.append(VOWELS[ch])
        elif ch in CONSONANTS:
            base = CONSONANTS[ch]
            nxt = word[i + 1] if i + 1 < n else ''

            if nxt in MATRAS:
                matra = MATRAS[nxt]
                # Word-final 'ा' is short in Hinglish (bada, chota); medial stays
                # long (naam, kaam, baat).
                if nxt == 'ा' and i + 2 == n:
                    matra = 'a'
                out.append(base + matra)
                i += 1
            elif nxt == VIRAMA:
                # Virama kills the inherent vowel: प + ् -> "p", not "pa".
                out.append(base)
                after_virama = True
                i += 1
            elif i + 1 == n:
                # Trailing consonants drop the inherent schwa: कल -> "kal", except
                # a semivowel closing a conjunct: आदित्य -> "aditya", not "adity".
                out.append(base + 'a' if was_after_virama and ch in SEMIVOWELS else base)
            else:
                out.append(base + 'a')
        elif ch in MATRAS:
            out.append(MATRAS[ch])
        elif not re.match(DEVANAGARI, ch):
            # Latin letters, digits and punctuation pass through untouched.
            out.append(ch)
        # Anything else is an unmapped Devanagari codepoint (stray nukta, rare
        # sign) and is dropped rather than leaked into a Roman-script line.

        i += 1

    return ''.join(out)


def to_hinglish(text: str) -> str:
    """
    Render text as Roman-script Hinglish.

    Devanagari is transliterated; Latin text (English words in a code-mixed
    sentence, or a fully English sentence) is returned untouched. Safe to call
    more than once - it is idempotent for text already in Latin script.
    """
    if not text or not re.search(DEVANAGARI, text):
        return text

    # Compose decomposed nukta forms (ड + ़ -> ड़) so they match CONSONANTS
    # instead of leaving a bare nukta in the output.
    text = unicodedata.normalize('NFC', text)

    converted = []
    for word in text.split():
        stripped = word.strip('.,!?;:')
        trailing = word[len(stripped):] if len(word) > len(stripped) else ''

        if stripped in WORD_MAP:
            converted.append(WORD_MAP[stripped] + trailing)
        elif re.search(DEVANAGARI, stripped):
            converted.append(_transliterate_word(stripped).lower() + trailing)
        else:
            # Latin word inside a code-mixed sentence. Emit it verbatim so "I",
            # "API" and "Q3" keep their casing instead of being lowercased.
            converted.append(word)

    sentence = ' '.join(converted).strip()
    if sentence:
        sentence = sentence[0].upper() + sentence[1:]
    return sentence


def is_valid_transcript(text: str) -> bool:
    """
    True when text is real speech worth showing in the live feed.

    Rejects empties, known Whisper silence-hallucinations, and segments in
    scripts this app never expects (Arabic, Cyrillic, CJK, Hebrew).
    """
    if not text or not text.strip():
        return False
    if FOREIGN_SCRIPTS.search(text):
        return False
    if text.strip().strip('.,!?').lower() in HALLUCINATION_PHRASES:
        return False
    return True
