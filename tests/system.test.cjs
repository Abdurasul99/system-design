const {test}=require('node:test')
const assert=require('node:assert/strict')
const filesystem=require('node:fs')
const path=require('node:path')
const virtualMachine=require('node:vm')
const root=filesystem.existsSync(path.join(__dirname,'../dist/index.html'))?path.join(__dirname,'../dist'):path.join(__dirname,'..')
const markup=filesystem.readFileSync(path.join(root,'index.html'),'utf8')
const scripts=Array.from(markup.matchAll(/<script src="([^"]+)"/g),match=>match[1])
const assets=scripts.map(reference=>reference.split('?')[0])
const source=assets.map(filename=>filesystem.readFileSync(path.join(root,filename),'utf8')).join('\n')
function application(initial='{}'){
    const elements=new Map()
    let persisted=initial
    let pending
    function node(identifier){
        if(!elements.has(identifier)){
            elements.set(identifier,{value:'',innerHTML:'',textContent:'',insertAdjacentHTML(position,content){this.innerHTML+=content},classList:{remove(){}},scrollIntoView(){},pauseAnimations(){},remove(){elements.delete(identifier)}})
        }
        return elements.get(identifier)
    }
    const context=virtualMachine.createContext({
        document:{getElementById:node,querySelector:node,documentElement:{}},
        localStorage:{getItem(){return persisted},setItem(key,value){persisted=value}},
        window:{addEventListener(){},scrollTo(){},matchMedia(){return {matches:false}}},
        scrollTo(){},innerWidth:1280,URL,
        setTimeout(callback){pending=callback;return 1},
        clearTimeout(){pending=null}
    })
    const run=expression=>virtualMachine.runInContext(expression,context)
    run(source)
    return {run,node,tick(){pending()},state(){return JSON.parse(persisted)}}
}
test('unit · capacity, queue and storage boundaries',()=>{
    const {run}=application()
    for(const [input,rate,count,bytes,capacity,backlog,storage] of [[500,400,1,200,400,6000,'8.64'],[500,250,2,200,500,0,'8.64'],[5000,1500,20,2000,30000,0,'864.00'],[0,10,1,100,10,0,'0.00']]){
        assert.deepEqual(Array.from(run('loadEstimate('+[input,rate,count,bytes].join(',')+')')),[capacity,backlog,storage])
    }
})
test('unit · invalid storage and out-of-range navigation',()=>{
    for(const state of ['null','broken','{"lesson":44,"language":8,"completed":"bad"}']){
        const {run}=application(state)
        assert.equal(run('choose(90);jump(-1);lesson+language+step'),0)
    }
})
test('unit · timer, speed, boundary step and replay',()=>{
    const {run,tick}=application()
    run('play()')
    tick()
    assert.equal(run('step'),1)
    run('changeSpeed();changeSpeed();changeSpeed()')
    assert.equal(run('speed'),1)
    tick()
    tick()
    tick()
    assert.equal(run('step'),3)
    assert.equal(run('timer'),null)
    assert.equal(run('play();step'),0)
    assert.equal(run('play();timer'),null)
})
test('unit · multilingual data and date integrity',()=>{
    const {run}=application()
    assert.equal(run('curriculum.length===17 && tests.length===17 && terms.length===17 && references.length===17'),true)
    assert.equal(run('curriculum.every(section=>section.length===13&&section.every((row,index)=>row.length===[3,3,1,4,3,4,3,4,3,4,3,3,3][index]&&row.every(text=>text.trim())))'),true)
    assert.equal(run('caseData.length===42 && reports.length===42 && new Set(reports).size===42'),true)
    assert.equal(run('caseData.every(record=>record.question.split("|").length===3&&record.date<="2026-12-14"&&Number.isFinite(Date.parse(record.date))&&validLesson(record.related)&&new URL(reports[record.index]).protocol==="https:")'),true)
    assert.equal(run('dictionary.concat(terms).every(row=>row.length===4&&row.every(value=>value.trim()))'),true)
    assert.equal(run('new Set(directory.map(row=>row[0])).size'),500)
})
test('integration · save and restore completed lessons, active module and language',()=>{
    const {run,state}=application()
    run('language=2;choose(16);mark();choose(4);mark();mark()')
    assert.deepEqual(state(),{language:2,lesson:4,completed:[16]})
    const restored=application(JSON.stringify(state()))
    assert.equal(restored.run('lesson'),4)
    assert.equal(restored.run('language'),2)
    assert.equal(restored.run('completed[0]'),16)
})
test('integration · company filtering and return to lesson',()=>{
    const {run,node}=application()
    run('showCompanies();keyword="anthropic";companyList()')
    assert.equal(node('companyList').innerHTML.match(/class="case"/g).length,2)
    run('filter="Directory";keyword="";companyList()')
    assert.equal(node('companyList').innerHTML.match(/class="case"/g).length,500)
    run('openCase(4);jump(2);language=1;render()')
    assert.equal(run('step'),2)
    assert.match(node('explain').innerHTML,/eight small batches/)
    run('choose(0)')
    assert.equal(run('selectedCase'),null)
    assert.match(node('h1').textContent,/Request lifecycle/)
})
for(const language of [0,1,2]){
    test('integration · all notes and assessment choices in language '+language,()=>{
        const {run,node}=application()
        run('language='+language)
        for(let index=0;index<17;index++){
            run('choose('+index+');tab=1;render()')
            assert.doesNotMatch(node('content').innerHTML,/undefined|NaN|\[object Object\]/)
            run('tab=2;render()')
            assert.equal(run('tests[lesson][1].length'),3)
            for(let choice=0;choice<3;choice++){
                run('checkAnswer('+choice+')')
                assert.equal(node('feedback').textContent.startsWith(['Верно','Correct','정답입니다'][language]),choice===run('tests[lesson][2]'))
            }
        }
    })
    for(const width of [390,1280]){
        test('integration · render all 236 stages at '+width+' in language '+language,()=>{
            const {run,node}=application()
            run('language='+language+';innerWidth='+width)
            for(let index=0;index<59;index++){
                run(index<17?'choose('+index+')':'openCase('+(index-17)+')')
                assert.equal(run('current()[2][0].split(",").length'),4)
                for(let step=0;step<4;step++){
                    run('jump('+step+')')
                    assert.ok(node('scene').innerHTML.includes('data-scenario="'+index+'" data-phase="'+step+'"'))
                    assert.doesNotMatch(node('scene').innerHTML+node('explain').innerHTML,/undefined|NaN|\[object Object\]/)
                    assert.ok(run('current()[4+step*2].length===3 && translate(current()[4+step*2]).length>=12'))
                    assert.ok(run('stage(step)[0].split(" ")[0].split(">").every(value=>Number(value)>=0&&Number(value)<4)'))
                }
            }
        })
    }
}
test('integration · GPU allocation follows each phase',()=>{
    const {run,node}=application()
    run('openCase(4);jump(2)')
    assert.match(node('extra').innerHTML,/8 независимых/)
    run('jump(3)')
    assert.equal(node('scene').innerHTML.split('#51ead4').length-1,8)
    assert.match(node('extra').innerHTML,/1 общий/)
})
test('unit · no missing local assets or embedded remote scripts',()=>{
    assert.equal(assets.length,7)
    for(const asset of assets){
        assert.match(asset,/^[a-z]+\.js$/)
        assert.ok(filesystem.statSync(path.join(root,asset)).size>0)
    }
})
test('integration · employer labels, counters and language switching',()=>{
    const {run,node}=application()
    run('showCompanies()')
    assert.equal(run('employers.length'),24)
    for(let index=0;index<24;index++){
        run('selectEmployer('+index+')')
        const count=run('caseData.filter(record=>record.company===employer).length')
        assert.equal(node('companyList').innerHTML.match(/class="case"/g).length,count)
    }
    run('selectEmployer(3);language=2;render()')
    assert.equal(run('employer'),'OpenAI')
    assert.equal(node('companyList').innerHTML.match(/class="case"/g).length,2)
    run('selectEmployer(-1)')
    assert.equal(node('companyList').innerHTML.match(/class="case"/g).length,42)
})
test('brand assets · each employer has a distinct local SVG and accessible name',()=>{
    const {run}=application()
    const names=Array.from(run('employers'))
    assert.equal(run('new Set(Object.values(companyLogos)).size'),names.length)
    for(const name of names){
        const label=run('badge('+JSON.stringify(name)+')')
        assert.ok(label.includes(name))
        const data=label.match(/src="data:image\/svg\+xml;base64,([^"]+)"/)
        assert.ok(data)
        const graphic=Buffer.from(data[1],'base64').toString('utf8')
        assert.match(graphic,/<svg .*viewBox=/)
        assert.doesNotMatch(graphic,/<script|<foreignObject|href="https?:|onload=|onerror=/i)
    }
})
test('brand assets · logos appear in filters, cards, details and translated views',()=>{
    const {run,node}=application()
    for(const language of [0,1,2]){
        run('language='+language+';showCompanies()')
        assert.equal(node('content').innerHTML.match(/<img /g).length,24)
        assert.equal(node('companyList').innerHTML.match(/<img /g).length,42)
        for(let index=0;index<42;index++){
            run('openCase('+index+')')
            assert.ok(node('topic').innerHTML.includes(run('companyLogos[selectedCase.company]')))
        }
    }
})
test('release · browser script versions match the deployed files',()=>{
    const crypto=require('node:crypto')
    for(const asset of assets){
        const version=crypto.createHash('sha256').update(filesystem.readFileSync(path.join(root,asset))).digest('hex').slice(0,12)
        assert.ok(scripts.includes(asset+'?v='+version))
    }
})

test('integration · review choice updates sum, average and count',function(){
    const {run,node} = application()
    run('openCase(9)')
    for(const rating of [1,2,3,4,5]){
        run('selectRating('+rating+');jump(3)')
        assert.ok(node('scene').innerHTML.includes(((36+rating)/10).toFixed(1)+' ★'))
    }
})
test('unit · every case has three source descriptions',function(){
    const {run} = application()
    assert.equal(run('caseBriefs.length === caseData.length && caseBriefs.every(brief => brief.split("|").length === 3 && brief.split("|").every(text => text.length > 10))'),true)
})
test('integration · direct links and navigation within employers',function(){
    const {run} = application()
    run('openDirectLink("https://example.org/?company=ElevenLabs")')
    assert.equal(run('employer'),'ElevenLabs')
    run('openDirectLink("https://example.org/?case=23")')
    for(const index of [24,25,26,23]){
        run('nextCompanyCase()')
        assert.equal(run('selectedCase.index'),index)
    }
    run('openDirectLink("https://example.org/?case=999")')
    assert.equal(run('selectedCase.index'),23)
})
