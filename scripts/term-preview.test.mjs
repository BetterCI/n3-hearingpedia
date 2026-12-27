import {test} from 'node:test';
import assert from 'node:assert/strict';
import {firstDefinition,linkedTerms,illustration,isTerm} from '../src/lib/term-preview.ts';
import {comparisons,comparisonsFor} from '../src/data/comparisons.ts';

test('Definitions use the first complete sentence and plain text for inline notation',()=>{
  const intro='**基频**是[声音](../sound/)的 $f_0$。[1](#ref-source)第二句。';
  assert.equal(firstDefinition(intro,'摘要'),'基频是声音的 f₀。');
  assert.equal(firstDefinition('包含 $x(t)^2$ 的例子。','摘要'),'摘要');
  assert.equal(firstDefinition('导言\n\n下一段。','摘要'),'摘要');
  assert.equal(firstDefinition('<img src="a.svg">插图。','摘要'),'摘要');
});
test('Only explicit article paths become candidates, excluding people and courses',()=>{
  const text='耳蜗、[基频](../fundamental-frequency/)、[F0](../fundamental-frequency/)、[1](#ref-source)';
  assert.deepEqual([...linkedTerms(text)],['fundamental-frequency']);
  for(const kind of ['course','person'])assert.equal(isTerm({data:{kind}}),false);
  assert.ok(isTerm({data:{kind:'technology'}}));
});
test('Illustrations are local, carry alternative text, and prefer diagrams to photos',()=>{
  const entry={data:{},body:'<img src="https://example.org/figure.svg" alt="ignore"><img src="/n3-hearingpedia/figures/photo.jpg" alt="照片"><img src="/n3-hearingpedia/figures/term.svg" alt="示意图">'};
  assert.deepEqual(illustration(entry),{src:'figures/term.svg',alt:'示意图'});
  assert.equal(illustration(entry,'photo.jpg').alt,'照片');
  assert.equal(illustration(entry,'other.svg'),undefined);
});
test('Each comparison has stable navigation, both readings, practice and attribution',()=>{
  assert.equal(new Set(comparisons.map(c=>c.id)).size,comparisons.length);
  for(const c of comparisons){
    assert.match(c.id,/^[a-z-]+$/);
    for(const side of [c.left,c.right]){
      assert.ok(comparisonsFor(side.slug).includes(c));
      assert.ok(side.definition&&side.example&&side.english);
    }
    assert.ok(c.labs.length&&c.sources.length);
  }
  assert.equal(comparisonsFor('air-and-bone-conduction').length,1);
});
