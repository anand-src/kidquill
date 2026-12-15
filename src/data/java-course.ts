import type { Language } from './curriculum'
import type { Question } from './schema'
import raw from './java-data'

type Entry = [string, string, string, [string, [number, string, string, string, string][]][]]
const units = raw as unknown as Entry[]
const pad = (n:number) => String(n+1).padStart(2,'0')
export const javaCourse: Language = {
  id:'java', name:'Java Programming', mark:'J',
  description:'Learn Java from printing your first value to objects and exception handling.',
  topics:units.map(([title,description],i)=>({id:'java-unit-'+pad(i), title,description,level:i+1,questionCount:400})),
  load:async()=>bank ??= javaCourse.topics.flatMap((_,i)=>Array.from({length:40},(_,n)=>javaQuestions(i,n)).flat())
}
let bank: Question[] | undefined
export function javaQuestions(i:number,n:number):Question[] {
  const topic='java-unit-'+pad(i)
  const unit=units[i]
  const key=i*40+n
  const ready=snapshots.get(key)
  if (ready) return ready
  const result=unit[3].map<Question>(([template,answers],j)=>{
    const a=12+(17*n+j*3+i)%40, b=2+(n+j+i)%6
    const source=template.replace(/charAt|ArrayList|ArithmeticException|Box|A|B/g,x=>x==='A'?String(a):x==='B'?String(b):x)
    const cut=source.replaceAll('||','@@').lastIndexOf('|')
    const code=(cut<0?'':source.slice(0,cut).trim()+'\n')+'System.out.print('+source.slice(cut+1)+');'
    const [p,...values]=answers[n]
    const options=values.map((text,k)=>({id:'abcd'.charAt(k),text}))
    return {id:'java-start-'+pad(i)+'-'+pad(n)+'-'+pad(j), language:'java',topic,level:i+1,difficulty:'beginner',
      type:'output',question:'What does this Java code print inside main?',code,options,correctOptionIds:['abcd'.charAt(p)],
      explanation:unit[2]+' The output is '+values[p]+'.',hint:unit[1],tags:[topic],version:1}
  })
  snapshots.set(key,result)
  return result
}
const snapshots = new Map<number, Question[]>()
