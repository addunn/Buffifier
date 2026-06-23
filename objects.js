import { BaseClass, List } from './buffifier.js'

export class App extends BaseClass {
  static {
    this.buffify({
      props: [
        ['prop1', 'uint32'],
        ['prop2', ObjectA],
        ['prop3', 'boolean'],
        ['prop4', List]
      ]
    })
  }
}

export class ObjectA extends BaseClass {
  static {
    this.buffify({
      props: [
        ['a', 'uint32'],
        ['b', 'uint64']
      ]
    })
  }
}
