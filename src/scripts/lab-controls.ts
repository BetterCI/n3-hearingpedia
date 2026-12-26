export const input = (id: string) => document.getElementById(id) as HTMLInputElement;
export const value = (id: string) => Number(input(id).value);
export function write(id: string, text: string) {
  document.getElementById(id)!.textContent = text;
}

// Presets update related parameters together, then refresh the chart and readouts once.
export function controls(onChange: (reset: boolean) => void) {
  const defaults = Array.from(document.querySelectorAll<HTMLInputElement>('.adjust input'), el=>({el,initial:el.value}));
  const ranges = document.querySelectorAll<HTMLInputElement>('.adjust input[type="range"]');
  const presets = Array.from(document.querySelectorAll<HTMLButtonElement>('.adjust [data-values]'), btn => ({
    btn, entries: Object.entries<number>(JSON.parse(btn.dataset.values!)),
  }));
  function refresh(reset = false) {
    for(const range of ranges){
      const text = range.value + range.dataset.unit;
      write(range.id+'-val',text);
      range.setAttribute('aria-valuetext',text);
    }
    for(const {btn,entries} of presets) {
      btn.setAttribute('aria-pressed',String(entries.every(([id,v])=>Number(input(id).value)===v)));
    }
    onChange(reset);
  }
  for(const range of ranges) range.oninput=()=>refresh();
  for(const {btn,entries} of presets) btn.onclick=()=>{
    for(const [id,v] of entries) input(id).value=String(v);
    refresh();
  };
  document.querySelector<HTMLButtonElement>('.adjust .reset')!.onclick = () => {
    for(const {el,initial} of defaults) el.value=initial;
    refresh(true);
  };
  refresh(true);
  return refresh;
}
