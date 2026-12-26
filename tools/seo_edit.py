"""Small SEO helpers for guide pages: retitle, re-describe, add FAQs (visible + FAQPage JSON-LD)."""
import json, re, html

def load(f): return open(f, encoding='utf-8').read()
def save(f, t): open(f, 'w', encoding='utf-8').write(t)

def set_title(t, title):
    esc = html.escape(title, quote=False)
    t, n = re.subn(r'<title>[^<]*</title>', f'<title>{esc}</title>', t, 1); assert n
    for prop in ['og:title', 'twitter:title']:
        t = re.sub(r'(<meta (?:property|name)="%s" content=")[^"]*' % prop, lambda m: m.group(1) + html.escape(title), t)
    return t

def set_desc(t, d):
    e = html.escape(d)
    t, n = re.subn(r'(<meta name="description" content=")[^"]*', lambda m: m.group(1) + e, t, 1); assert n
    for prop in ['og:description', 'twitter:description']:
        t = re.sub(r'(<meta (?:property|name)="%s" content=")[^"]*' % prop, lambda m: m.group(1) + e, t)
    return t

def set_h1(t, h1):
    t, n = re.subn(r'(<h1[^>]*>).*?(</h1>)', lambda m: m.group(1) + h1 + m.group(2), t, 1, flags=re.S); assert n
    return t

def add_faqs(t, faqs, before_question=None):
    """faqs: list of (question, answer_text). Inserted before `before_question` (visible + schema), else at end."""
    # visible
    items = ''.join(f'<details class="faq__item"><summary>{html.escape(q, quote=False)}</summary><div class="faq__a"><p>{html.escape(a, quote=False)}</p></div></details>\n' for q, a in faqs)
    if before_question:
        key = f'<details class="faq__item"><summary>{html.escape(before_question, quote=False)}'
        i = t.find(key)
        if i < 0:
            key = f'<details class="faq__item"><summary>{before_question}'
            i = t.find(key)
        assert i >= 0, before_question
    else:
        j = t.find('<div class="faq"'); assert j >= 0
        i = t.find('</div>\n</section>', j)
        # find end of faq container: last </details> after j
        k = t.rfind('</details>', j, t.find('</section>', j)); i = k + len('</details>\n')
    t = t[:i] + items + t[i:]
    # schema
    for m in re.finditer(r'(<script type="application/ld\+json">)(.*?)(</script>)', t, re.S):
        try: data = json.loads(m.group(2))
        except Exception: continue
        blocks = data if isinstance(data, list) else data.get('@graph', [data]) if isinstance(data, dict) else []
        target = None
        for b in (blocks if isinstance(blocks, list) else [blocks]):
            if isinstance(b, dict) and b.get('@type') == 'FAQPage': target = b
        if not target: continue
        ents = target['mainEntity']
        new = [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faqs]
        pos = len(ents)
        if before_question:
            for n_, e in enumerate(ents):
                if e.get('name') == before_question: pos = n_
        ents[pos:pos] = new
        out = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
        t = t[:m.start(2)] + out + t[m.end(2):]
        return t
    raise AssertionError('no FAQPage schema')

def insert_before(t, marker, block):
    i = t.find(marker); assert i >= 0, marker
    return t[:i] + block + t[i:]

def replace_faq(t, question, answer, new_question=None):
    nq = new_question or question
    qe = html.escape(question, quote=False)
    pat = re.compile(r'<details class="faq__item"><summary>' + re.escape(qe) + r'</summary><div class="faq__a"><p>.*?</p></div></details>', re.S)
    rep = f'<details class="faq__item"><summary>{html.escape(nq, quote=False)}</summary><div class="faq__a"><p>{html.escape(answer, quote=False)}</p></div></details>'
    t, n = pat.subn(lambda m: rep, t, 1); assert n, question
    for m in re.finditer(r'(<script type="application/ld\+json">)(.*?)(</script>)', t, re.S):
        try: data = json.loads(m.group(2))
        except Exception: continue
        if not (isinstance(data, dict) and data.get('@type') == 'FAQPage'): continue
        hit = False
        for e in data['mainEntity']:
            if e.get('name') == question:
                e['name'] = nq; e['acceptedAnswer']['text'] = answer; hit = True
        assert hit, 'schema ' + question
        out = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
        return t[:m.start(2)] + out + t[m.end(2):]
    raise AssertionError('no schema')
