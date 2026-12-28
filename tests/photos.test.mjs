import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

test('Clubman history is chronological with metadata-free WebP pairs',async()=>{
  const root=new URL('../workshop/',import.meta.url)
  const {photoHistory}=JSON.parse(await readFile(new URL('data/clubman/project.json',root)))
  const seen=new Set()
  let last=''
  for(const day of photoHistory){
    for(const photo of day.photos){
      const stamp=day.date+'T'+photo.time
      assert(stamp>=last,photo.id)
      last=stamp
      assert(!seen.has(photo.original))
      seen.add(photo.original)
      for(const size of ['','thumb/']){
        const image=await readFile(new URL('images/clubman/'+size+photo.id+'.webp',root))
        assert.equal(image.toString('ascii',8,12),'WEBP')
        assert.equal(image.readUInt32LE(4)+8,image.length)
        for(let offset=12;offset<image.length;){
          const chunk=image.toString('ascii',offset,offset+4)
          assert(!['EXIF','XMP '].includes(chunk),photo.id)
          const length=image.readUInt32LE(offset+4)
          offset+=8+length+(length%2)
        }
      }
    }
  }
  assert(seen.size>=65)
})
