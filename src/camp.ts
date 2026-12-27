import { buy, equip, items, price, sell, stages, stars, tools, train, units, type Save } from './data.ts'
import { box, disc, gold, ink, jade, line, medal, paper, rect, red, txt, type C } from './paint.ts'

type Region=(x:number,y:number,w:number,h:number,click:()=>void)=>void
type Tab='kit'|'shop'|'drill'|'stars'
type Decision={kind:'buy'|'sell'|'train',id:number}
type View={c:C,s:Save,touch:Region}
type Actions={save:()=>void,msg:(message:string)=>void}

const tabs:ReadonlyArray<readonly [Tab,string]>=[['kit','编配'],['shop','仓库'],['drill','练兵'],['stars','将星']]
const slots=['军械一','军械二','军械三','护符一','护符二']
const shopOrder=[5,6,7,8,3,4,0,1,2]
const faded='#b8c7b5'
const field='#204549'
const hairline='#698776'
const muted='#6d6352'
const noTouch:Region=()=>{}

const listTools=(s:Save)=>s.loadout.slice(0,3).filter(id=>id>=0).length
const bonus=(level:number)=>(level-1)*11

function plate(c:C,x:number,y:number,w:number,h:number,color=ink,outline=gold){
  box(c,x,y+3,w,h,'#132e3436','',13)
  box(c,x,y,w,h,color,outline,13)
}

function action(v:View,x:number,y:number,w:number,h:number,label:string,cb:()=>void,primary=true){
  const {c,touch}=v
  plate(c,x,y,w,h,primary?red:ink)
  txt(c,label,x+w/2,y+h/2,27,paper,'center',true,w-24)
  touch(x,y,w,h,cb)
}

export class Camp {
  private tab:Tab='kit'
  private slot=0
  private pending:Decision|null=null

  dismiss(){
    if(!this.pending)return false
    this.pending=null
    return true
  }

  draw(c:C,s:Save,region:Region,save:()=>void,msg:(message:string)=>void){
    const actions={save,msg}
    const touch:Region=this.pending?noTouch:(x,y,w,h,click)=>region(x,y,w,h,()=>{if(!this.pending)click()})
    const v={c,s,touch}
    for(const [index,[tab,label]] of tabs.entries()){
      const x=130+298*index
      const active=this.tab===tab
      plate(c,x,182,286,64,active?red:ink)
      if(active)line(c,[x+85,237,x+201,237],gold,1)
      txt(c,label,x+143,214,32,paper,'center',true)
      v.touch(x,182,286,64,()=>{this.tab=tab})
    }
    if(this.tab==='kit')this.drawKit(v,actions)
    else if(this.tab==='shop')this.drawShop(v)
    else if(this.tab==='drill')this.drawDrill(v)
    else this.drawStars(v)
    if(this.pending)this.drawDecision({c,s,touch:region},actions,this.pending)
  }

  private drawKit(v:View,{save,msg}:Actions){
    const {c,s,touch}=v
    const slot=this.slot
    const talisman=slot>=3
    const current=s.loadout[slot]
    txt(c,'军械',130,278,26,ink,'left',true)
    txt(c,'护符',130,499,26,ink,'left',true)
    for(const [i,label] of slots.entries()){
      const y=i<3?300+i*59:521+(i-3)*59
      const selected=i===slot
      const assigned=s.loadout[i]
      plate(c,130,y,464,53,selected?jade:ink,selected?gold:hairline)
      txt(c,label,153,y+27,22,selected?paper:faded,'left')
      txt(c,items[assigned]?.name??'空槽',330,y+27,27,assigned>=0?paper:faded,'left',assigned>=0)
      if(selected)disc(c,570,y+26,5,gold)
      touch(130,y-2,464,57,()=>{this.slot=i})
    }
    txt(c,'点左侧槽位，再点对应物品装备或交换。',130,667,22,muted,'left')
    txt(c,'军械共用气力，护符在战斗中自动生效。',130,697,22,muted,'left')

    plate(c,618,269,692,443)
    const inventory=s.owned.filter(id=>!!items[id]&&(id>=tools.length)===talisman).sort((a,b)=>a-b)
    txt(c,slots[slot],645,301,31,paper,'left',true)
    txt(c,talisman?'选择要装备的护符':'选择要装备的军械',1280,302,22,faded,'right')
    line(c,[645,328,1284,328],gold,1)

    for(const [i,id] of inventory.entries()){
      const x=645+i%2*325
      const y=344+Math.floor(i/2)*93
      const item=items[id]
      const equipped=s.loadout.indexOf(id)
      plate(c,x,y,313,79,id===current?jade:field,id===current?gold:hairline)
      txt(c,item.name,x+15,y+24,26,paper,'left',true)
      if(equipped>=0)txt(c,slots[equipped],x+297,y+24,19,gold,'right')
      txt(c,item.desc,x+15,y+56,21,faded,'left')
      touch(x,y,313,79,()=>{
        if(this.slot!==slot)return
        if(s.loadout[slot]===id){msg('此物已在当前槽位');return}
        if(!equip(s,slot,id)){msg('当前槽位无法装配');return}
        save()
        msg(item.name+'已装配')
      })
    }

    if(!inventory.length){
      txt(c,'仓中暂无护符',964,432,35,paper,'center',true)
      txt(c,'到仓库选购，护符装备后随军生效。',964,482,24,faded)
    }

    if(current>=0){
      if(!talisman&&listTools(s)===1){
        txt(c,'留一件军械随军',645,671,23,faded,'left')
      }else{
        action(v,645,640,286,58,'卸下当前装备',()=>{
          if(this.slot!==slot)return
          if(slot<3&&listTools(s)<=1){msg('至少留一件军械随军');return}
          if(s.loadout[slot]<0)return
          s.loadout[slot]=-1
          save()
          msg('装备已放回仓库')
        },false)
      }
    }
    action(v,969,640,314,58,'前往仓库',()=>{this.tab='shop'},!inventory.length)
  }

  private drawShop(v:View){
    const {c,s,touch}=v
    for(const [i,id] of shopOrder.entries()){
      const x=130+(i%3)*397
      const y=269+Math.floor(i/3)*147
      const item=items[id]
      const owned=s.owned.includes(id)
      const equipped=s.loadout.indexOf(id)
      const free=id<3
      const canBuy=s.coins>=item.price
      plate(c,x,y,386,134,owned?field:ink,owned?gold:hairline)
      txt(c,item.name,x+18,y+27,29,paper,'left',true)
      txt(c,equipped>=0?slots[equipped]:id<tools.length?'军械':'护符',x+367,y+27,20,gold,'right')
      txt(c,item.desc,x+18,y+63,22,faded,'left')
      const label=free?(owned?'前往编配':'通过 '+stages[id-1].id+' 领取'):
        owned?'卖出  ＋'+Math.floor(item.price/2)+' 铜钱':'购入  '+item.price+' 铜钱'
      const available=owned||!free&&canBuy
      box(c,x+12,y+83,362,41,available?(owned?jade:red):'#254043',available?gold:hairline,8)
      txt(c,label,x+193,y+104,23,available?paper:faded,'center',available)
      if(!owned&&free)continue
      touch(x,y,386,134,()=>{
        if(free){
          this.slot=equipped
          if(this.slot<0){
            const empty=s.loadout.slice(0,3).indexOf(-1)
            this.slot=empty>=0?empty:0
          }
          this.tab='kit'
        }else this.pending={kind:owned?'sell':'buy',id}
      })
    }
  }

  private drawDrill(v:View){
    const {c,s}=v
    for(const [i,unit] of units.entries()){
      const y=269+i*89
      const open=i<=s.cleared
      const level=s.levels[i]
      const max=level>=5
      plate(c,130,y,1180,80,open?ink:'#234345',open?gold:hairline)
      medal(c,unit.art,180,y+40,27,open?gold:hairline)
      txt(c,unit.name,230,y+25,29,paper,'left',true)
      txt(c,unit.desc,230,y+56,22,faded,'left')
      if(open){
        txt(c,'阶位 '+level+' / 5',550,y+40,24,paper,'left')
        txt(c,'生命、伤害  ＋'+bonus(level)+'%',745,y+40,24,faded,'left')
      }
      if(!open){
        txt(c,'通过 '+stages[i-1].id+' 后解锁',1275,y+40,24,faded,'right')
      }else if(max){
        txt(c,'已达最高阶',1275,y+40,24,gold,'right')
      }else{
        action(v,1038,y+10,251,59,'训练 '+price(s,i)+' 铜钱',()=>{this.pending={kind:'train',id:i}},s.coins>=price(s,i))
      }
    }
  }

  private drawStars({c,s}:View){
    for(const [i,star] of stars.entries()){
      const x=130+(i%4)*298
      const y=269+Math.floor(i/4)*147
      const level=s.skills[i]
      plate(c,x,y,286,133,level?field:ink,level?gold:hairline)
      txt(c,star.name,x+17,y+34,29,paper,'left',true)
      for(let tier=0;tier<3;tier++)disc(c,x+210+tier*22,y+31,5,tier<level?gold:'#3f5954',tier<level?'':hairline)
      txt(c,star.desc,x+17,y+75,22,level?paper:faded,'left',false,254)
      txt(c,level?'第 '+level+' 阶':'未点亮',x+17,y+108,21,level?gold:faded,'left')
    }
  }

  private drawDecision(v:View,actions:Actions,decision:Decision){
    const {c,s}=v
    const {kind,id}=decision
    const isTraining=kind==='train'
    const name=isTraining?units[id].name:items[id].name
    const cost=isTraining?price(s,id):kind==='sell'?Math.floor(items[id].price/2):items[id].price
    const equipped=s.loadout.indexOf(id)
    const balance=kind==='sell'?s.coins+cost:s.coins-cost
    const blocked=kind==='sell'?equipped>=0&&equipped<3&&listTools(s)<=1:balance<0
    const verb=isTraining?'训练':kind==='buy'?'购入':'卖出'
    const effect=isTraining?
      '第 '+s.levels[id]+' 阶 → 第 '+(s.levels[id]+1)+' 阶   ·   生命、伤害 ＋'+bonus(s.levels[id])+'% → ＋'+bonus(s.levels[id]+1)+'%':
      kind==='sell'&&equipped>=0?'将从'+slots[equipped]+'卸下并出售':items[id].desc
    rect(c,130,182,1180,533,'#101d25bd')
    plate(c,378,314,684,298,'#17383d')
    box(c,390,326,660,274,'#00000000','#eac27d63',9)
    txt(c,verb+name,720,370,40,paper,'center',true)
    txt(c,effect,720,423,25,faded,'center',false,612)
    const amount=kind==='sell'?'得 '+cost:'支付 '+cost
    const explanation=blocked?(kind==='sell'?'请先换上另一件军械':'还差 '+(-balance)+' 铜钱'):
      amount+' 铜钱  ·  余 '+balance+' 铜钱'
    txt(c,explanation,720,475,26,blocked?'#f3a994':gold)
    action(v,423,530,282,58,blocked?'返回':'取消',()=>{if(this.pending===decision)this.dismiss()},false)
    if(!blocked)action(v,735,530,282,58,'确认'+verb,()=>this.confirm(s,actions,decision))
  }

  private confirm(s:Save,{save,msg}:Actions,decision:Decision){
    if(this.pending!==decision)return
    this.dismiss()
    const {kind,id}=decision
    if(kind==='buy'){
      if(!buy(s,id)){msg('购入失败，请检查仓库与铜钱');return}
      save()
      msg('已购入'+items[id].name)
      return
    }
    if(kind==='train'){
      if(!train(s,id)){msg('当前无法训练');return}
      save()
      msg(units[id].name+'升至第 '+s.levels[id]+' 阶')
      return
    }
    const equipped=s.loadout.indexOf(id)
    if(equipped>=0&&equipped<3&&listTools(s)<=1){msg('请先换上另一件军械');return}
    if(equipped>=0)s.loadout[equipped]=-1
    if(!sell(s,id)){
      if(equipped>=0)s.loadout[equipped]=id
      msg('此物无法出售')
      return
    }
    save()
    msg('已卖出'+items[id].name)
  }
}
