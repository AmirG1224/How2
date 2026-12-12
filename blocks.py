"""Interactive lesson blocks: schema validation and server-side grading.

A lesson's `blocks` column holds a JSON list of steps. Each block has a stable `id`
(so saved answers survive reordering) and a `type`. Validation raises BlockError
with a message an admin can act on.
"""
import re, secrets

GRADED = ('multiple_choice', 'true_false', 'ordering', 'matching', 'fill_blank')
TYPES = ('text', 'callout', 'multiple_choice', 'true_false', 'ordering', 'matching', 'fill_blank',
         'scenario', 'checklist', 'flashcards', 'calculator', 'reflection', 'video')
# Fields of the browser money tools a calculator block can pre-fill (see static/js/tools/calculators.js).
TOOL_FIELDS = {
    'budget': ('income', 'housing', 'food', 'transport', 'utilities', 'other', 'savings'),
    'paycheck': ('rate', 'hours', 'salary', 'federal', 'state', 'ss', 'medicare'),
    'savings': ('goal', 'current', 'monthly', 'rate'),
    'emergency': ('costs', 'months', 'current', 'monthly'),
    'debt': ('extra',),
    'card': ('balance', 'apr', 'minPct', 'minFloor', 'fixed'),
    'loan': ('principal', 'apr', 'term', 'insurance', 'gas', 'maintenance', 'registration'),
    'rent': ('income', 'pct', 'first', 'deposit', 'fees', 'moving', 'other'),
    'apartment': ('rent', 'utilities', 'groceries', 'transport', 'internet', 'other'),
    'hourly': ('hourly', 'yearly', 'hours', 'unpaid'),
    'compound': ('monthly', 'rate', 'startA', 'startB', 'endAge'),
    'unit': (),
    'tip': ('bill', 'tipPct', 'people'),
}
VIDEO = re.compile(r'https://www\.youtube-nocookie\.com/embed/[A-Za-z0-9_-]+')
MAX_BLOCKS = 60


class BlockError(ValueError):
    pass


def _text(v, where, name, lo=1, hi=500):
    if not isinstance(v, str) or not lo <= len(v.strip()) or len(v) > hi:
        raise BlockError(f'{where}: "{name}" must be text of {lo} to {hi} characters.' if lo else f'{where}: "{name}" must be text of at most {hi} characters.')
    return v.strip()


def _list(v, where, name, lo, hi):
    if not isinstance(v, list) or not lo <= len(v) <= hi:
        raise BlockError(f'{where}: "{name}" needs {lo} to {hi} entries.')
    return v


def _num(v, where, name):
    if isinstance(v, bool) or not isinstance(v, (int, float)) or v != v or abs(v) > 1e12:
        raise BlockError(f'{where}: "{name}" must be a number.')
    return v


def validate_lesson_extras(objectives, vocabulary, audience):
    _list(objectives, 'Objectives', 'objectives', 0, 10)
    objectives = [_text(o, f'Objective {i + 1}', 'text', 1, 200) for i, o in enumerate(objectives)]
    _list(vocabulary, 'Vocabulary', 'vocabulary', 0, 30)
    vocab = []
    for i, v in enumerate(vocabulary):
        if not isinstance(v, dict): raise BlockError(f'Vocabulary {i + 1}: expected a term and a definition.')
        vocab.append({'term': _text(v.get('term'), f'Vocabulary {i + 1}', 'term', 1, 80),
                      'definition': _text(v.get('definition'), f'Vocabulary {i + 1}', 'definition', 1, 400)})
    return objectives, vocab, _text(audience, 'Audience', 'audience', 0, 120)


def validate_blocks(blocks, vocabulary=()):
    """Return cleaned blocks (unknown keys dropped, missing ids assigned) or raise BlockError."""
    _list(blocks, 'Lesson', 'blocks', 0, MAX_BLOCKS)
    out, ids = [], set()
    for i, b in enumerate(blocks):
        where = f'Step {i + 1}'
        if not isinstance(b, dict): raise BlockError(f'{where}: expected an object.')
        t = b.get('type')
        if t not in TYPES: raise BlockError(f'{where}: unknown block type "{t}".')
        where += f' ({t})'
        bid = b.get('id') or 'b' + secrets.token_hex(4)
        if not isinstance(bid, str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,40}', bid) or bid in ids:
            raise BlockError(f'{where}: "id" must be unique letters, digits, - or _.')
        ids.add(bid)
        c = {'id': bid, 'type': t}
        explanation = lambda: _text(b.get('explanation', ''), where, 'explanation', 0, 1000)
        if t == 'text':
            c['body'] = _text(b.get('body'), where, 'body', 1, 8000)
        elif t == 'callout':
            if b.get('style') not in ('tip', 'warning', 'safety', 'mistakes'): raise BlockError(f'{where}: "style" must be tip, warning, safety or mistakes.')
            c.update(style=b['style'], title=_text(b.get('title', ''), where, 'title', 0, 120), body=_text(b.get('body'), where, 'body', 1, 2000))
        elif t == 'multiple_choice':
            c['question'] = _text(b.get('question'), where, 'question')
            opts = []
            for j, o in enumerate(_list(b.get('options'), where, 'options', 2, 6)):
                if not isinstance(o, dict) or not isinstance(o.get('correct'), bool): raise BlockError(f'{where}: option {j + 1} must have text and correct true/false.')
                opts.append({'text': _text(o.get('text'), where, f'option {j + 1}', 1, 300), 'correct': o['correct'],
                             'explanation': _text(o.get('explanation', ''), where, f'option {j + 1} explanation', 0, 500)})
            if not any(o['correct'] for o in opts): raise BlockError(f'{where}: mark at least one option correct.')
            c['options'] = opts
        elif t == 'true_false':
            if not isinstance(b.get('answer'), bool): raise BlockError(f'{where}: "answer" must be true or false.')
            c.update(statement=_text(b.get('statement'), where, 'statement'), answer=b['answer'], explanation=explanation())
        elif t == 'ordering':
            items = _list(b.get('items'), where, 'items', 2, 8)
            c.update(prompt=_text(b.get('prompt'), where, 'prompt'), items=[_text(x, where, f'item {j + 1}', 1, 300) for j, x in enumerate(items)], explanation=explanation())
        elif t == 'matching':
            pairs = []
            for j, p in enumerate(_list(b.get('pairs'), where, 'pairs', 2, 8)):
                if not isinstance(p, dict): raise BlockError(f'{where}: pair {j + 1} needs a term and a definition.')
                pairs.append({'term': _text(p.get('term'), where, f'pair {j + 1} term', 1, 120), 'definition': _text(p.get('definition'), where, f'pair {j + 1} definition', 1, 300)})
            if len({p['definition'].lower() for p in pairs}) < len(pairs): raise BlockError(f'{where}: definitions must all be different.')
            c.update(prompt=_text(b.get('prompt'), where, 'prompt'), pairs=pairs, explanation=explanation())
        elif t == 'fill_blank':
            c.update(prompt=_text(b.get('prompt'), where, 'prompt'), kind=b.get('kind'), explanation=explanation())
            if c['kind'] == 'number':
                c['answer'] = _num(b.get('answer'), where, 'answer')
                c['tolerance'] = _num(b.get('tolerance', 0), where, 'tolerance')
                if c['tolerance'] < 0: raise BlockError(f'{where}: "tolerance" cannot be negative.')
            elif c['kind'] == 'text':
                c['accepted'] = [_text(x, where, f'accepted answer {j + 1}', 1, 120) for j, x in enumerate(_list(b.get('accepted'), where, 'accepted', 1, 10))]
            else: raise BlockError(f'{where}: "kind" must be number or text.')
        elif t == 'scenario':
            nodes = _list(b.get('nodes'), where, 'nodes', 1, 20)
            c['title'] = _text(b.get('title', ''), where, 'title', 0, 120)
            c['nodes'] = []
            for n, node in enumerate(nodes):
                nw = f'{where} node {n + 1}'
                if not isinstance(node, dict): raise BlockError(f'{nw}: expected an object.')
                choices = []
                for j, ch in enumerate(_list(node.get('choices', []), nw, 'choices', 0, 4)):
                    if not isinstance(ch, dict): raise BlockError(f'{nw}: choice {j + 1} must be an object.')
                    nxt = ch.get('next')
                    # Choices may only lead to a later node, so every story reaches an end.
                    if nxt is not None and (isinstance(nxt, bool) or not isinstance(nxt, int) or not n < nxt < len(nodes)):
                        raise BlockError(f'{nw}: choice {j + 1} must lead to a later node or end the story.')
                    choices.append({'label': _text(ch.get('label'), nw, f'choice {j + 1}', 1, 200), 'feedback': _text(ch.get('feedback', ''), nw, f'choice {j + 1} feedback', 0, 1000), 'next': nxt})
                c['nodes'].append({'text': _text(node.get('text'), nw, 'text', 1, 2000), 'choices': choices})
        elif t == 'checklist':
            c.update(title=_text(b.get('title', ''), where, 'title', 0, 120), items=[_text(x, where, f'item {j + 1}', 1, 300) for j, x in enumerate(_list(b.get('items'), where, 'items', 1, 20))])
        elif t == 'flashcards':
            if not vocabulary: raise BlockError(f'{where}: add lesson vocabulary first; flashcards are built from it.')
            c['title'] = _text(b.get('title', ''), where, 'title', 0, 120)
        elif t == 'calculator':
            tool, values = b.get('tool'), b.get('values', {})
            if tool not in TOOL_FIELDS: raise BlockError(f'{where}: "tool" must be one of {", ".join(TOOL_FIELDS)}.')
            if not isinstance(values, dict) or any(k not in TOOL_FIELDS[tool] for k in values): raise BlockError(f'{where}: values must use the fields {", ".join(TOOL_FIELDS[tool])}.')
            c.update(tool=tool, values={k: _num(v, where, k) for k, v in values.items()})
            if any(v < 0 for v in c['values'].values()): raise BlockError(f'{where}: example values cannot be negative.')
        elif t == 'reflection':
            c['prompt'] = _text(b.get('prompt'), where, 'prompt')
        elif t == 'video':
            if not isinstance(b.get('url'), str) or not VIDEO.fullmatch(b['url']): raise BlockError(f'{where}: use a https://www.youtube-nocookie.com/embed/ address.')
            c.update(url=b['url'], title=_text(b.get('title'), where, 'title', 1, 200))
        out.append(c)
    return out


def _norm(s):
    return ' '.join(str(s).lower().split())


def grade(block, response):
    """True if `response` answers a graded block correctly. Raises BlockError for a malformed response."""
    t = block['type']
    bad = BlockError('That answer is not in the expected format.')
    if t == 'multiple_choice':
        if not isinstance(response, list) or not all(isinstance(i, int) and not isinstance(i, bool) and 0 <= i < len(block['options']) for i in response): raise bad
        return set(response) == {i for i, o in enumerate(block['options']) if o['correct']}
    if t == 'true_false':
        if not isinstance(response, bool): raise bad
        return response == block['answer']
    if t in ('ordering', 'matching'):
        n = len(block['items' if t == 'ordering' else 'pairs'])
        if not isinstance(response, list) or len(response) != n or not all(isinstance(i, int) and not isinstance(i, bool) for i in response): raise bad
        if t == 'ordering' and sorted(response) != list(range(n)): raise bad
        if t == 'matching' and not all(0 <= i < n for i in response): raise bad
        return response == list(range(n))
    if t == 'fill_blank':
        if not isinstance(response, str) or len(response) > 200: raise bad
        if block['kind'] == 'text': return _norm(response) in {_norm(a) for a in block['accepted']}
        try: value = float(response.replace(',', '').replace('$', '').replace('%', '').strip())
        except ValueError: return False
        return abs(value - block['answer']) <= block['tolerance'] + 1e-9
    raise BlockError('This step is not graded.')
