"""Compile the original r/GTII post (_inputs/gtii/original-reddit-post.md) into
src/content/longform/gtii.md: light cleanup only (entities, headings, figures,
tables, typos). Run from the repo root: python3 tools/compile-gtii.py"""
import re, pathlib

src = pathlib.Path('_inputs/gtii/original-reddit-post.md').read_text()
s = src.replace('&amp;#x200B;', '').replace('&amp;', '&')

# Drop the reading-device hint (the page is responsive), keep the rest of the intro.
s = s.replace(" I also recommend that you read it on desktop for the smoothest experience.", "")
intro, rest = s.split('**TL;DR', 1)
intro = intro.strip().strip('*').strip()
tldr_raw, rest = rest.split('\n', 1)
tldr = re.sub(r'\*+', '', '**TL;DR' + tldr_raw).replace('TL;DR - ', '').strip()

# Typos (wording otherwise untouched)
fixes = {
    'close his position in by either': 'close his position by either',
    'a lot money goes': 'a lot of money goes',
    'walk away with the all money': 'walk away with all the money',
    '50 million fakes shares': '50 million fake shares',
    'if you do chose to participate': 'if you do choose to participate',
    'bonafide impossible': 'bona fide impossible',
    'The SEC does not make information': 'The SEC does not make information',
    '(*It\'s worth noting that at the time of writing, the warrants are in the money, so the short sellers are already deeply under water)*':
        '*(It\'s worth noting that at the time of writing, the warrants are in the money, so the short sellers are already deeply under water.)*',
    '***special*** ***dividends***': '*special dividends*',
    '***only invest what you can afford to lose and*** ***treat the investment like a high probability lottery ticket***':
        '***only invest what you can afford to lose and treat the investment like a high probability lottery ticket***',
    '* Deliver all the outstanding dividends': '* Deliver all the outstanding dividends',
}
for a, b in fixes.items():
    rest = rest.replace(a, b)

# Headings: '# X' -> '## X'
rest = re.sub(r'^# (.+)$', r'## \1', rest, flags=re.M)

# Glossary short definitions -> definition list
terms = ['Real Shares', 'Float', 'Synthetic Shares', 'IOUs', 'Fake Shares', 'Shares in Circulation']
dl = ['<dl>']
for t in terms:
    m = re.search(r'^\*\*' + re.escape(t) + r'\*\* (.+)$', rest, flags=re.M)
    body = m.group(1).strip()
    body = body[0].upper() + body[1:]
    body = re.sub(r'^(Are|Is|Refer to) ', lambda x: {'Are':'','Is':'','Refer to':''}[x.group(1)], body)
    body = body[0].upper() + body[1:]
    if not body.endswith('.'): body += '.'
    body = body.replace('Float + total Fake Shares', 'Float + total Fake&nbsp;Shares')
    dl.append(f'<dt>{t}</dt><dd>{body}</dd>')
    rest = rest.replace(m.group(0) + '\n', '', 1)
dl.append('</dl>')
rest = rest.replace('## The Perfect Set Up', '\n'.join(dl) + '\n\n## The Perfect Set Up', 1)

# Tables -> HTML
def table(md, cap):
    rows = [r.strip().strip('|').split('|') for r in md.strip().split('\n')]
    head = [c.strip().strip('*') for c in rows[0]]
    body = rows[2:]
    h = ''.join(f'<th scope="col">{c}</th>' for c in head)
    b = ''.join('<tr>' + ''.join(f'<td>{c.strip()}</td>' for c in r) + '</tr>' for r in body)
    return f'<div class="tbl" role="region" aria-label="{cap}" tabindex="0"><div class="cap">{cap}</div><table><thead><tr>{h}</tr></thead><tbody>{b}</tbody></table></div>'

for n in (1, 2):
    pat = re.compile(r'\*\*\*Table ' + str(n) + r':\*\*\*\n\n((?:\|.*\|\n)+)')
    m = pat.search(rest)
    rest = rest.replace(m.group(0), table(m.group(1), f'Table {n}') + '\n')

# Figures
alts = {
 '4xe6dpl8sfv61': 'Diagram: 20 million real shares, plus Shorty’s 30 million IOUs, plus other fake shares, make up the total shares in circulation.',
 'wcbp5peasfv61': 'Diagram: after Shorty converts his debt, 50 million real shares plus other fake shares make up the total shares in circulation.',
 'h8sxa65rffv61': 'Diagram: a short seller borrows from a lender and sells to Tommy, so the lender is left holding synthetic shares.',
 'xi110n4tffv61': 'Diagram: a naked short seller sells IOUs to Tommy, adding IOUs to the total shares in circulation.',
 '074xcfg3wkv61': 'Diagram: the company pays dividends on real shares, and short sellers pay the dividends on fake shares.',
 'sdew3q0nelv61': 'Diagram: real shares map to keychains delivered to real-shareholders of record; fake shares map to keychains owed to fake-shareholders of record.',
 '1y7uumj5nlv61': 'Diagram: short sellers buy 5 million keychains from real-shareholders of record and deliver them to fake-shareholders of record.',
 'n4o8fxhjnlv61': 'Diagram: with fake shares far above the float, short sellers buy all 10 million keychains, deliver them, then re-buy and re-deliver the same keychains until every fake-shareholder of record is paid.',
}
sizes = {'4xe6dpl8sfv61':(2000,600),'wcbp5peasfv61':(2000,500),'h8sxa65rffv61':(2000,1000),'xi110n4tffv61':(2000,1000),
         '074xcfg3wkv61':(2000,900),'sdew3q0nelv61':(2000,1400),'1y7uumj5nlv61':(2000,1400),'n4o8fxhjnlv61':(2000,3200)}
count = [0]
def fig(m):
    count[0] += 1
    cap, fid = m.group(1), m.group(2)
    w, h = sizes[fid]
    return (f'<figure class="diagram"><a class="zoom" href="/img/gtii/{fid}.png" aria-label="Open figure {count[0]} full size"><img src="/img/gtii/{fid}.png" alt="{alts[fid]}" width="{w}" height="{h}" loading="lazy"></a>'
            f'<figcaption><span class="fn">Fig. {count[0]}</span>{cap}</figcaption></figure>')
rest = re.sub(r'^\[([^\]]+)\]\(https://preview\.redd\.it/([a-z0-9]+)\.png[^)]*\)$', fig, rest, flags=re.M)
assert count[0] == 8, count[0]

# Section break and closing
rest = rest.replace('*...*', '---')
rest = rest.replace('Here are some additional resources to check out:', '## Additional resources\n\nHere are some additional resources to check out:')
rest = rest.replace('***Disclaimer: This is not Financial Advice. I am not a Financial Advisor. Do not take any of this as Investment Advice. I am not responsible for any money that you lose/gain or any actions that you take after reading this post.***',
                    '<p class="aside"><strong>Disclaimer:</strong> This is not Financial Advice. I am not a Financial Advisor. Do not take any of this as Investment Advice. I am not responsible for any money that you lose/gain or any actions that you take after reading this post.</p>')
rest = re.sub(r'\n{3,}', '\n\n', rest).strip() + '\n'

front = f'''---
title: The GTII report
description: Research report, April 2021. How naked short selling, death spiral financing and cashless dividends set up a short squeeze in GTII. Originally posted on r/GTII.
originalTitle: "$GTII Naked Short Squeeze - Ultimate DD"
published: 2021-04-27
intro: "{intro.replace('"', '\\"')}"
tldr: "{tldr.replace('"', '\\"')}"
---

'''
pathlib.Path('src/content/longform/gtii.md').write_text(front + rest)
print('ok', len(rest.split()), 'words')
