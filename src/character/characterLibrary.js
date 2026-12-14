export const CHARACTER_PRESETS={
 hero_blue_hoodie:{name:'Hero',jacket:'#1678e8',pants:'#202d48',head:'#fffdf7'},
 friend_red_jacket:{name:'Friend',jacket:'#d85c45',pants:'#29374b',head:'#fffdf7'},
 mentor_green:{name:'Mentor',jacket:'#4f9165',pants:'#3c4550',head:'#f4e8d5'},
 rival_dark:{name:'Rival',jacket:'#34394f',pants:'#171d2b',head:'#e8e6df'},
 worker_yellow:{name:'Worker',jacket:'#e5b63e',pants:'#39485a',head:'#fffdf7'}
};
export function getCharacterPreset(id){
 return CHARACTER_PRESETS[id]||CHARACTER_PRESETS.hero_blue_hoodie;
}
