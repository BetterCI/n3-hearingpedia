export type Destination = {
  path:string;
  title:string;
  short:string;
  icon:string;
  note?:string;
};

export const exploreLinks:Destination[]=[
  {path:'explore',title:'概念目录',short:'概念',icon:'M3 4Q8 3 12 6Q16 3 21 4V19Q16 18 12 21Q8 18 3 19ZM12 6V21'},
  {path:'films',title:'科普短片',short:'短片',icon:'M3 5H21V19H3ZM10 9L15 12L10 15Z'},
  {path:'lab',title:'听觉实验',short:'实验',icon:'M2 12H5L8 4L12 20L16 8L19 12H22'},
  {path:'worlds',title:'听觉世界模拟器',short:'听觉世界',icon:'M2 12H6L9 4L13 20L16 8L18 12H22M3 8A10 10 0 0 1 21 8M3 16A10 10 0 0 0 21 16'},
  {path:'museum',title:'错觉博物馆',short:'博物馆',icon:'M21 13a9 9 0 1 0-9 8 6 6 0 1 0-6-6 3 3 0 1 0 3-3'},
  {path:'history',title:'听觉科学史博物馆',short:'科学史',icon:'M2 9L12 3L22 9H2ZM5 11V19M12 11V19M19 11V19M2 21H22'},
  {path:'learn',title:'学习路线',short:'学习',icon:'M2 9L12 4L22 9L12 14ZM6 11V17Q12 21 18 17V11M22 9V16'},
  {path:'models',title:'计算模型',short:'模型',icon:'M12 2L21 7V17L12 22L3 17V7ZM3 7L12 12L21 7M12 12V22M7.5 4.5L16.5 9.5'},
  {path:'map',title:'知识地图',short:'地图',icon:'M3 5L9 3L15 5L21 3V19L15 21L9 19L3 21ZM9 3V19M15 5V21'}
];

export const referenceLinks:Destination[]=[
  {path:'glossary',title:'中英文术语表',short:'术语表',note:'按中英文或缩写查释义',icon:'M4 20V5A2 2 0 0 1 6 3H20V21H6A2 2 0 0 1 6 17H20M9 13L12 6L15 13M10 11H14'},
  {path:'compare',title:'易混概念对比',short:'概念对比',note:'并排看定义、例子和图解',icon:'M3 5H9V19H3ZM15 5H21V19H15ZM12 3V21'},
  {path:'gallery',title:'科学插图馆',short:'插图馆',note:'放大看图，追溯原文出处',icon:'M3 4H21V20H3ZM3 16L8 11L14 17M12 15L16 11L21 16M16 8A1 1 0 1 1 14 8A1 1 0 1 1 16 8'}
];

export const moreLinks:Destination[]=[
  {path:'topics',title:'研究专题',short:'专题',icon:'M12 3L22 8L12 13L2 8ZM2 12L12 17L22 12M2 16L12 21L22 16'},
  {path:'people',title:'研究人物',short:'人物',icon:'M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7M4 21A8 7 0 0 1 20 21'},
  {path:'about',title:'关于本站',short:'关于',icon:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M12 11V17M12 7V7.3'}
];
