const isMainThread = typeof WorkerGlobalScope === 'undefined'
const threadName = isMainThread ? 'main' : location.search.slice(1)

const config = {
  allocate: 100000000 // 100 MB (is 8 bytes aligned)
}



const storeTypes = Object.freeze({
  reference: 0,
  value: 1
})

const zones = Object.freeze({
  a: 0,
  b: 1
})


export class Buffifier {
  static buffer = null

  static workers = new Map()

  // #region Typed Arrays

  static typedArrays = {
    int8: null,
    uint8: null,

    int16: null,
    uint16: null,

    int32: null,
    uint32: null,

    int64: null,
    uint64: null
  }



  // #endregion

  // #region Buffer Header Offsets

  /*
    BUFFER HEADER:
    (64 bit aligned)
      uint32 zoneA search start index for free block
      uint32 zoneB search start index for free block
  */
  static bufferHeaderOffset = Object.freeze({
    zoneASearch: 0, // uint32
    zoneBSearch: 1, // uint32
  })

  // #endregion

  // #region Object Header Offsets
  
  // OBJECT HEADER: int32: allocated/unallocated,  uint16: generation, uint16: type,
  // (64 bit aligned)
  static objectHeaderOffset = Object.freeze({
    occupied: 0, // int32
    generation: 1, // uint16
    type: 2 // uint16
  })

  // #endregion


  // int32 index that starts the actual data
  static zoneAStartIndex = null
  static zoneBStartIndex = null


  static zoneABlockSizeInt32 = 16250
  static zoneBBlockSizeInt32 = 65000

  /*  
    NOTES:
      - buffer is structured like this:
        - Biggest objects are allocated at the right of the buffer at a fixed size starting at the very end and moving left...
        - Second biggest items define the block sizes that are allocated starting from the left
  */

  static buffify(o) {
    console.log(`[${threadName}] Buffifier.buffify()`, this.name, o)

    // basically take `o` and record: prop bytes, prop offsets, total bytes.

    /*

      After all classes are buffified, we have details for all types
    
      buffifer.init will: 
        - Determine the largest object and make that go into zone B
        - Transform the types to an array to get a number for a type id.
      
    */


    //const classes = {
      /*
        'App': {
          cls: App,
          zone: 0,
          props: {
            prop1: {},
            prop2: {}
          }
        }

      */
    //}

    // typesArray.push(this)

    // OBJECT DATA: type, block

    // on buffify, just register object type and do setters/getters of props

    // OBJECT GETTER NEEDS: zone, typedArray, block, typedOffset, getTransform
    // OBJECT SETTER NEEDS: zone, typedArray, block, typedOffset, setTransform
    //
    //      - block is known on construction

    // get all the props and info: typedArray, typedArrayOffset...
    //    - when accessing a prop:
    //      - get value (v) directly from typedArray on typedArrayOffset (including through getter)
    //        - if it's a primitive value type:
    //          - just return v
    //        - if it's an object value type:
    //          - just return `new cls(v)`
    //        - if it's an object reference:
    //          - unpack to get block index and generation number

    const name = this.name

      /*
        'App': {
          cls: App,
          zone: 0,
          props: {
            prop1: {},
            prop2: {}
          }
        }

      */
    

    const sortedProps = (Array.isArray(o) ? o : o.props).toSorted()

    const props = {}

    // TODO: Maybe not hard code 8
    let bytesOffset = 8

    for (const [propName, propType] of sortedProps) {

      // Assume object
      let bytes = 4
      let name = propType.name
      let primitive = false

      if(typeof propType === 'string') {
        // value
        bytes = types[propType].bytes
        name = propType
        primitive = true
      }
      
      // check if bytesOffset is aligned with current type...
      // ... adjust bytesOffset if not.

      bytesOffset += Buffifier.computeAdditionalOffset(bytesOffset, bytes)

      // Assume at this point bytesOffset is aligned for the current type ...

      // if it's 2 bytes type... to get the int8 offset starting at first int8 of block index...
      // ... [0,1,2,3,4,5,6,7]
      // ... [0  ,1  ,2  ,3  ,4  ,5  ,6  ,7  ,8  ,9  ]
      // ... [0      ,1      ,2      ,3      ,4      ,5      ]

      // Do we just do bytesOffset / propTypeBytes ... 8 / 2 = 4

      // So to get the propOffsetIndex, we do bytesOffset / propTypeBytes ...
      const offset = bytesOffset / bytes

      // Then we increment bytesOffset by propTypeBytes
      bytesOffset += bytes

      props[propName] = {
        name,
        offset,
        bytes,
        primitive
      }


    }

    let totalBytes = Buffifier.computeAdditionalOffset(bytesOffset, 8)



    classes[name] = {
      cls: this,
      totalBytes,
      zone: zones.a,
      props
    }



    // prob do this last for safety
    /*
    for (const method of ['valueOf', 'toString', 'toJSON']) {
      // adds it as an instance prop
      Object.defineProperty(this.prototype, method, {
        value() {
          // ... return the packed value of the all prop values
        },
        writable: true,
        configurable: true,
        enumerable: false
      })

    }
    */
  }

  // (9, 8) = 7, (0, 4) = 0, (1, 4) = 3
  static computeAdditionalOffset(currentBytesOffset, bytes) {
    const remainder = currentBytesOffset % bytes

    return remainder === 0 ? 0 : bytes - remainder
  }

  static initMemory = (root, sab) => {
    if (sab === undefined) {
      this.buffer = new SharedArrayBuffer(config.allocate)
    } else {
      this.buffer = sab
    }

    

    this.typedArrays.int8 = new Int32Array(this.buffer)
    this.typedArrays.uint8 = new Uint32Array(this.buffer)

    this.typedArrays.int16 = new Int16Array(this.buffer)
    this.typedArrays.uint16 = new Uint16Array(this.buffer)

    this.typedArrays.int32 = new Int32Array(this.buffer)
    this.typedArrays.uint32 = new Uint32Array(this.buffer)

    this.typedArrays.int64 = new BigInt64Array(this.buffer)
    this.typedArrays.uint64 = new BigUint64Array(this.buffer)

    this.zoneAStartIndex = Object.keys(this.bufferHeaderOffset).length
    this.zoneBStartIndex = this.buffer.byteLength / 4 - zoneBBlockSizeInt32

    if(isMainThread) {
      this.typedArrays.int32[bufferHeaderOffset.zoneASearch] = zoneAStartIndex
      this.typedArrays.int32[bufferHeaderOffset.zoneBSearch] = zoneBStartIndex
    }

    this.rootObject = new root()
  }

  static onWorkerMessage = ({ data }) => {
    const [name, message] = data

    console.log(`[${threadName}] BaseClass.onWorkerMessage()`, name, message)

    const { worker, canvas, clsName } = this.workers.get(name)

    const params = canvas === null ? [['init', clsName, this.buffer]] : [['init', clsName, this.buffer, canvas], [canvas]]

    worker.postMessage(...params)
  }

  static init({ root, main, threads }) {
    // TODO: Add protective errors for invalid params

    // Create ids for each type and assign to static prop ...
    

    // this._t = types[this.constructor.name]

    for (const [k, v] of Object.entries(types)) {
      console.log(`${key}: ${value}`);



    }

    Object.defineProperty(this.prototype, propName, {
      get: Buffifier.propGetter(name, propName),
      set: Buffifier.propSetter(v, name, propName),
      enumerable: true
    })
    
    /*
      float64: {
        //id: 8,
        cls: ,
        props: ,
        bytes: 8,
        typedArray: Buffifier.uint64Array,
        get: TypeConverter.uint64ToFloat64,
        set: TypeConverter.float64ToUint64
      },
    */


    if (isMainThread) {
      this.initMemory(root)

      let id = 1

      for (const t of threads) {
        const [cls, c] = t.length ? t : [t]

        let count = typeof c === 'number' ? c : 1
        let canvas = typeof c === 'string' ? document.getElementById(c).transferControlToOffscreen() : null

        for (let n = 0; n < count; n++) {
          const name = cls.name + '_worker' + id++

          const worker = new Worker('index.js?' + name, { name, type: 'module' })

          worker.addEventListener('message', this.onWorkerMessage)

          this.workers.set(name, {
            clsName: cls.name,
            worker,
            canvas
          })
        }
      }
    } else {
      addEventListener('message', ({ data }) => {
        const [message, clsName, sab, canvas] = data
        console.log(`[${threadName}] worker received`, message, sab, canvas)

        this.initMemory(root, sab)

        let cls = null
        for (const t of threads) {
          const checkCls = t.length ? t[0] : t
          if (clsName === checkCls.name) {
            cls = checkCls
            break
          }
        }

        const threadInstance = new cls()

        threadInstance.init(this.rootObject, canvas)
      })

      postMessage([threadName, 'loaded'])
    }
  }

  static valueTypePropGetter() {}

  static valueTypePropSetter() {}

  static propGetter(name, propName) {
    /*
      name,
      offset,
      bytes,
      primitive

    */
    const prop = classes[name].props[propName]


    if(prop.primitive) {
      Atomics.load(this.typedArrays[prop.name], prop.offset)
    }

  }

  static propSetter(v, name, propName) {
    return () => {
      
    }
  }

  static createInstance = (cls) => {
    // search blocks starting from allocation search start
    // once found:
    //    - mark as allocated so no other thread can take it

    // TODO: Might be able to speed this up if we set zoneSearch at the end of this. Look into this.

    let zone = cls.name === 'List' ? zones.b : zones.a

    let index = Atomics.load(this.typedArrays.int32, zone === 0 ? bufferHeaderOffset.zoneASearch : bufferHeaderOffset.zoneBSearch)

    const chg = zone === 0 ? this.zoneABlockSizeInt32 : -this.zoneBBlockSizeInt32

    while(Atomics.compareExchange(this.typedArrays.int32, index, 0, 1) !== 0) {
      index += chg
    }

    // index is now at the allocated block

    

    // int32: [0  ,1  ,2  ,3  ]
    // int16: [0,1,2,3,4,5,6,7]

    const genIndex = (index + 1) * 2
    const typeIndex = genIndex + 1

    // increment generation
    Atomics.add(this.typedArrays.uint16, genIndex, 1)

    // store type
    Atomics.store(this.typedArrays.uint16, typeIndex, cls._t)



  }

  static getInstance() {}

  static deleteInstance(instance) {
    // increment generation number (will make all pointers null)
    // set as deallocated
    // set allocation search start to this block only if this block is less than existing allocation search start.
  }
}

class TypeConverter {
  static buffer = new ArrayBuffer(8)

  static float32Arr = new Float32Array(this.buffer)
  static float64Arr = new Float64Array(this.buffer)

  static uint32Array = new Uint32Array(this.buffer)
  static uint64Array = new BigUint64Array(this.buffer)

  static float32ToUint32 = (n) => {
    this.float32Arr[0] = n
    return this.uint32Array[0]
  }

  static uint32ToFloat32 = (n) => {
    this.uint32Array[0] = n
    return this.float32Arr[0]
  }

  static float64ToUint64 = (n) => {
    this.float64Arr[0] = n
    return this.uint64Array[0]
  }

  static uint64ToFloat64 = (n) => {
    this.uint64Array[0] = n
    return this.float64Arr[0]
  }

  static boolToInt(b) {
    if (b) {
      return 1
    } else {
      return 0
    }
  }

  static intToBool(n) {
    return n !== 0
  }
}

const classes = {
  /*
    'App': {
      cls: App,
      props: {
        prop1: {},
        prop2: {}
      }
    }

  */
}


const types = {
  boolean: {
    //id: 0,

    bytes: 1,
    typedArray: Buffifier.typedArrays.uint8
    get: TypeConverter.intToBool,
    set: TypeConverter.boolToInt
  },
  int8: {
    //id: 1,

    bytes: 1,
    typedArray: Buffifier.typedArrays.int8
  },
  uint8: {
    //id: 2,

    bytes: 1,
    typedArray: Buffifier.typedArrays.uint8
  },
  int16: {
    //id: 3,

    bytes: 2,
    typedArray: Buffifier.typedArrays.int16
  },
  uint16: {
    //id: 4,

    bytes: 2,
    typedArray: Buffifier.typedArrays.uint16
  },
  int32: {
    //id: 5,

    bytes: 4,
    typedArray: Buffifier.typedArrays.int32
  },
  uint32: {
    //id: 6,

    bytes: 4,
    typedArray: Buffifier.typedArrays.uint32
  },
  float32: {
    //id: 7,

    bytes: 4,
    typedArray: Buffifier.typedArrays.uint32,
    get: TypeConverter.uint32ToFloat32,
    set: TypeConverter.float32ToUint32
  },
  float64: {
    //id: 8,

    bytes: 8,
    typedArray: Buffifier.typedArrays.uint64,
    get: TypeConverter.uint64ToFloat64,
    set: TypeConverter.float64ToUint64
  },
  int64: {
    //id: 9,

    bytes: 8,
    typedArray: Buffifier.typedArrays.int64
  },
  uint64: {
    //id: 10,

    bytes: 8,
    typedArray: Buffifier.typedArrays.uint64
  } /*,
  object: {
    bytes: 4,
    typedArray: Buffifier.uint32Array
  }*/
}

export class BaseClass {
  static buffify = Buffifier.buffify

  _value = null
  _props = null

  /*
  static buffify(o) {
    console.log(`[${threadName}] BaseClass.buffify()`, this.name, o)
  }
  */

  constructor(v) {
    console.log(`[${threadName}] BaseClass.constructor()`, v)

    if (v === undefined) {
      // unallocated instance
    } else if (typeof v === 'object') {
      // unallocated instance with defaults
    } else {
      // assume it's a number and it's an existing instance
      // v is the block index
      this._value = v
    }

    // if v === undefined
    //    it's a new instance so search for free block to set value (blockIndex?)
    // else
    //    if value type, store v as value.
    //    else v is the block index, store as value (blockIndex)
  }
}

export class List extends BaseClass {
  static {
    this.buffify({
      allocate: 262140, // allows about 65535 items
      props: [
        ['of', 'uint16'],
        ['count', 'uint16', 0]
      ]
    })
  }

  listType = null

  constructor(of) {
    /*
      Constructor will be called by
          user via new List(GridCell)
            - 'of' needs to be set to type id by calling super with { of: 5 }
            
        or...
          buffifier via new List(blockIndex)
            - 'of' and 'count' will already be good.
    */

    super({
      of: types[of.name].id
    })

    /*
    if(typeof o === 'string') {

    } else if (o instanceof BaseClass) {
      const name = o.name
    } else {
      throw new Error (`List constructor argument must be a string ('int16', 'uint32', ...) or a class extending BaseClass`)
    }
    */
  }
}
