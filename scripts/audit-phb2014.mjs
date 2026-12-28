// Esecuzione dalla radice di obr-initiative con Node 24. Legge il progetto e produce JSON su stdout.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const load = name => import(pathToFileURL(resolve('src', name+'.js')).href)
const C = await load('classFeatureCatalog'), D = await load('classFeatureDescriptions')
const {spellPreparationLimit} = await load('spellPreparationCore')
const K = await load('classFeatureCore')
const {phbCoverage} = await load('phbCoverage')
const {wizardCoverage} = await load('wizardCoverage')
const {sorcererCoverage} = await load('sorcererCoverage')
const {druidCoverage} = await load('druidCoverage')
const {clericCoverage} = await load('clericCoverage')
const { spellSlotMaximums } = await load('spellSlotCore')
const { subclassGrantedSpells, subclassSuggestedSpells } = await load('subclassSpellsCatalog')
const { derivedCharacterStats } = await load('characterDerivedStatsCore')
const db=JSON.parse(readFileSync('data/class-features/phb2014_classi_database_finale.json','utf8'))
await D.loadClassFeatureDescriptions()
const ph=C.CLASS_FEATURES.filter(f=>f.source==='phb2014'),src=[...db.privilegi,...db.opzioni]
const profile=(classId,level,subclassId='',ids)=>({characterBuild:[{classId,level,subclassId}],abilityModifiers:{str:2,dex:3,con:3,int:4,wis:4,cha:4},...(ids?{classFeaturesConfigured:true,enabledClassFeatureIds:ids}:{})})
const problems=[],checks={}
function check(key,where,a,b){
  checks[key]=(checks[key]||0)+1
  if(JSON.stringify(a)!==JSON.stringify(b)) problems.push({key,where,a,b})
}
check('identificativi','catalogo',ph.map(x=>x.id).sort(),src.map(x=>x.id).sort())
check('sottoclassi','catalogo',C.CLASS_FEATURE_SUBCLASSES.filter(s=>s.source==='phb2014').map(s=>s.id).sort(),db.sottoclassi.map(s=>s.id).sort())
const pools=C.CLASS_FEATURE_RESOURCE_POOL_BY_ID
const stats={Saggezza:'wis',Forza:'str',Destrezza:'dex',Intelligenza:'int',Carisma:'cha',Costituzione:'con'}
const fieldPools={ire:'barbaro-ira-usi',usi_incanalare_divinita:'chierico-incanalare-divinita-usi',usi_azione_impetuosa:'guerriero-azione-impetuosa-usi',usi_indomito:'guerriero-indomito-usi',punti_ki:'monaco-punti-ki',riserva_imposizione_delle_mani:'paladino-imposizione-mani-punti',punti_stregoneria:'stregone-punti-stregoneria'}
for(const cl of db.classi)for(const d of cl.progressione_livelli){
  const l=d.livello, id=cl.id, p=profile(id,l), loc=id+' '+l, b=p.characterBuild, s=derivedCharacterStats(p)
  check('competenza',loc,s.proficiency,d.bonus_competenza)
  if(['chierico','druido','mago','paladino'].includes(id))check('preparazione',loc,spellPreparationLimit(b,p.abilityModifiers),id==='paladino'?(l===1?null:4+Math.floor(l/2)):4+l)
  const saves=cl.tiri_salvezza.map(v=>stats[v])
  if(id==='ladro'&&l>=15)saves.push('wis')
  if(id==='monaco'&&l>=14)saves.push(...Object.values(stats))
  check('salvezza',loc,s.proficientSaves.slice().sort(),[...new Set(saves)].sort())
  check('slot',loc,spellSlotMaximums(b).slots,d.slot_incantesimo||{})
  if(id==='warlock')check('patto',loc,spellSlotMaximums(b).pact,{count:d.slot_magia_del_patto,level:d.livello_slot_magia_del_patto})
  for (const [k,pool] of Object.entries(fieldPools))if(d[k]){
    const mm=K.resolveClassFeatureResourceMaximum(pools.get(pool),b,p.abilityModifiers)
    check(k,loc,mm.unlimited?'illimitate':mm.maximum,d[k])
  }
  if(id==='druido'&&l>=2){
    const mm=K.resolveClassFeatureResourceMaximum(pools.get('druido-forma-selvatica-usi'),b)
    check('forme',loc,mm.unlimited?'illimitate':mm.maximum,l===20?'illimitate':d.forma_selvatica.usi) // Arcidruido prevale sulla tabella generica.
  }
  if(id==='bardo')check('dado bardo',loc,K.resolveClassFeatureResourceDie(pools.get('bardo-ispirazione-bardica-usi'),b),d.dado_ispirazione_bardica)
  if(id==='ladro')check('furtivo',loc,K.resolveClassFeatureDice(C.CLASS_FEATURE_BY_ID.get('ladro-attacco-furtivo'),b),d.attacco_furtivo)
  if(id==='warlock'&&l>=11)check('arcani',loc,K.resolveClassFeatureResourceMaximum(pools.get('warlock-arcanum-mistico-usi'),b).maximum,d.arcani_mistici.length)
}
const lists={}
for(const sub of db.sottoclassi)for(let l=1;l<=20;l++){
  const p=profile(sub.classe_id,l,sub.id),loc=sub.id+' '+l
  const a=C.getAvailableClassFeatures(p.characterBuild).filter(f=>f.source==='phb2014')
  check('filtro sottoclasse',loc,a.filter(f=>f.subclassId&&f.subclassId!==sub.id).length,0)
  if(/cavaliere-mistico|mistificatore-arcano/.test(sub.id)){
    const expected=l<3?{}:l<4?{1:2}:l<7?{1:3}:l<10?{1:4,2:2}:l<13?{1:4,2:3}:l<16?{1:4,2:3,3:2}:l<19?{1:4,2:3,3:3}:{1:4,2:3,3:3,4:1}
    check('terzi',loc,spellSlotMaximums(p.characterBuild).slots,expected)
  }
  const limits={paladino:[3,5,9,13,17],chierico:[1,3,5,7,9],warlock:[1,3,5,7,9]}[sub.classe_id]
  if(limits){
    const entries=subclassGrantedSpells(p), suggestions=subclassSuggestedSpells(p).length
    const light=sub.id==='chierico-dominio-della-luce'
    if(light)check('trucchetto di dominio',loc,entries.filter(g=>g.spellId==='light').length,1)
    const granted=light ? entries.filter(g=>g.spellId!=='light').length : entries.length
    const n=2*limits.filter(x=>x<=l).length
    check('liste',loc,[granted,suggestions],sub.classe_id==='warlock'?[0,n]:[n,0])
    if(l===20)lists[sub.id]=granted+suggestions
  }
}
const groups=[]
for(const parent of new Set(ph.filter(f=>f.collection==='opzioni').map(f=>f.parentFeatureId))){
 const opts=ph.filter(f=>f.parentFeatureId===parent&&f.collection==='opzioni')
 const {classId,subclassId}=opts[0]
 const data=[]
 for(let l=1;l<=20;l++){
   const p=profile(classId,l,subclassId,opts.map(x=>x.id))
   const count=C.getEnabledClassFeatures(p).filter(x=>opts.includes(x)).length
   if(count!==(data.at(-1)?.[1]||0))data.push([l,count])
 }
 groups.push({parent,data})
}
const land=ph.filter(f=>f.parentFeatureId==='druido-circolo-della-terra-incantesimi-del-circolo').map(f=>{
 const p=profile('druido',20,f.subclassId,[f.parentFeatureId,f.id])
 const counts = [3,5,7,9,20].map(l=>subclassGrantedSpells({...p,characterBuild:[{...p.characterBuild[0],level:l}]}).length)
 check("terreno", f.id, counts, [2,4,6,8,8])
 return [f.name,...counts]
})
const rows=ph.map(f=>{
  const id=f.id, s=src.find(x=>x.id===id), sub=db.sottoclassi.find(x=>x.id===f.subclassId)
  const cl=db.classi.find(x=>x.id===f.classId)
  const min=s.livelli?.[0]??s.livello_minimo??src.find(x=>x.id===s.parent_id)?.livelli?.[0]??1
  const sourceParent=s.parent_id?src.find(x=>x.id===s.parent_id):s
  check('classe',id,f.classId,sourceParent.classe_id)
  check('sottoclasse',id,f.subclassId||'',db.sottoclassi.find(x=>x.privilegi.includes(sourceParent.id))?.id||'')
  const p=profile(f.classId,min,f.subclassId,[id])
  check('livello',id,f.minimumLevel,min)
  check('abilitazione',id,C.getEnabledClassFeatures(p).some(o=>o.id===id),true)
  if(min>1)check('precedente',id,C.classFeatureAvailableForBuild(f,profile(f.classId,min-1,f.subclassId).characterBuild),false)
  const {kind,notes,files}=f.classId==='mago'?wizardCoverage(f):f.classId==='stregone'?sorcererCoverage(f):f.classId==='druido'?druidCoverage(f):f.classId==='chierico'?clericCoverage(f):phbCoverage(f)
  const adapter=C.classFeatureRuntimeSupport(f).adapter
  const cost=K.classFeatureResourceEntries(null,[f],pools,p.characterBuild,p.abilityModifiers)
  return {id,classe:cl.nome,nome:f.name,sub:sub?.nome||'Classe base',liv:min,livelli:s.livelli||[min],pag:f.page,voce:s.parent_id?'Opzione':'Privilegio',
    gruppo:ph.find(x=>x.id===f.parentFeatureId)?.name||'',esclusiva:!!f.optionGroup,prereq:s.prerequisito||'',iniziale:f.defaultEnabled,
    testo:!!D.classFeatureDescription(f),kind,notes:notes||'Nessuna gestione specifica individuata nei percorsi esaminati.',
    risorse:cost.map(x=>x.pool.name).join(', '),adapter:adapter||'',files:[...files],scheda:C.classFeatureIsReferenceOnly(f)?'Promemoria':C.classFeatureRuntimeSupport(f).ready?'Attivabile':'Manuale'}
})
if (process.argv.includes('--json')) console.log(JSON.stringify({ checks, problems, groups, land, lists, rows }, null, 2))
else {
  console.table(db.classi.map(({ nome }) => {
    const entries = rows.filter(r => r.classe === nome)
    return { classe: nome, voci: entries.length, ...Object.fromEntries(['Meccanica','Ausilio','Scelta','Scheda']
      .map(k => [k, entries.filter(r => r.kind === k).length])) }
  }))
  console.log('Confronti', Object.values(checks).reduce((a,b)=>a+b), 'problemi', problems.length)
  if (problems.length) console.table(problems)
}
if (problems.length) process.exitCode = 1
