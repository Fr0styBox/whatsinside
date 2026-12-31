const VALUES = ['whole number, 1 byte', 'whole number, 1 byte, with sign', 'whole number, 2 bytes', 'whole number, 2 bytes, with sign', 'whole number, 4 bytes', 'whole number, 4 bytes, with sign', 'number, 4 bytes', 'yes or no', 'words', 'list', 'whole number, 8 bytes', 'whole number, 8 bytes, with sign', 'number, 8 bytes']
const READ = ['u8', 'i8', 'u16', 'i16', 'u32', 'i32', 'f32', 'u8', null, null, 'u64', 'i64', 'f64']
const WIDTH = [1, 1, 2, 2, 4, 4, 4, 1, 0, 0, 8, 8, 8]
const TENSOR = { 0: 'F32', 1: 'F16', 2: 'Q4_0', 3: 'Q4_1', 6: 'Q5_0', 7: 'Q5_1', 8: 'Q8_0', 9: 'Q8_1', 10: 'Q2_K', 11: 'Q3_K', 12: 'Q4_K', 13: 'Q5_K', 14: 'Q6_K', 15: 'Q8_K', 16: 'IQ2_XXS', 17: 'IQ2_XS', 18: 'IQ3_XXS', 19: 'IQ1_S', 20: 'IQ4_NL', 21: 'IQ3_S', 22: 'IQ2_S', 23: 'IQ2_M', 24: 'I8', 25: 'I16', 26: 'I32', 27: 'I64', 28: 'F64', 29: 'IQ1_M', 30: 'BF16', 34: 'TQ1_0', 35: 'TQ2_0' }

export default {
  name: 'GGUF model',
  names: ['*.gguf'],
  starts: '47 47 55 46',
  shelf: 'AI models',
  story: 'An AI language model that runs on your own computer, for programs like llama.cpp, Ollama and LM Studio. The start of the file says what the model is called, how much text it can keep in mind and how it wants to be talked to. The rest, usually many gigabytes, is nothing but numbers.',
  tip: 'Only the start of the file is read here, so this works for huge models too.',
  sources: ['https://github.com/ggml-org/ggml/blob/master/docs/gguf.md'],
  by: 'matrixlolz',

  read(f, show) {
    const { tensors, notes } = f.group('Header', () => {
      f.expect('Signature', 'GGUF')
      const version = f.u32('Version')
      if (version > 0xffff) f.stop('This model was made for computers that store numbers the other way round. That kind isn’t read yet.')
      if (version < 2) f.stop('This is version 1 of GGUF, which was only used for a few weeks in 2023.')
      return { tensors: f.u64('Number of tables'), notes: f.u64('Number of notes') }
    })
    const words = (label) => f.text(label, f.u64('Length'))
    const value = (type, label) => {
      if (type === 8) return words(label)
      if (type === 7) return f.u8(label, '1 is yes, 0 is no.') === 1
      if (type === 9) {
        const inner = f.pick('List of', 4, VALUES), count = f.u64('How many')
        return f.quiet(label, () => {
          const some = []
          for (let i = 0; i < count; i++) {
            if (WIDTH[inner] && i >= 8) { f.bytes(label, (count - i) * WIDTH[inner]); break }
            const v = value(inner, label)
            if (i < 8) some.push(v)
          }
          return `${count.toLocaleString('en')} values: ${some.join(', ')}${count > 8 ? ', …' : ''}`
        })
      }
      if (!READ[type]) f.stop(`A note has a kind of value nobody has seen before (${type}).`)
      return f[READ[type]](label)
    }

    const all = {}
    for (let i = 0; i < notes; i++) {
      f.group('Note', (node) => {
        const name = words('Name')
        node.value = name
        all[name] = value(f.pick('Kind of value', 4, VALUES), name)
      })
    }
    const kinds = new Map()
    let size = 0
    const tables = []
    for (let i = 0; i < tensors; i++) {
      f.group('Table of numbers', (node) => {
        const name = words('Name')
        const shape = f.numbers('Shape', f.u32('Dimensions'), 8)
        const type = f.pick('Stored as', 4, TENSOR, 'Q4 means about 4 bits for each number. Fewer bits make the model smaller and a little less clever.')
        f.u64('Where it is', 'Counted from the end of the notes.')
        node.value = name
        const count = shape.reduce((n, x) => n * x, 1)
        size += count
        kinds.set(TENSOR[type] || type, (kinds.get(TENSOR[type] || type) || 0) + count)
        tables.push([name, shape.join(' × '), TENSOR[type] || type])
      })
    }
    if (f.left) f.bytes('The numbers', f.left, 'What the model has learned.')

    const about = (key) => all[`${all['general.architecture']}.${key}`]
    show.fact('Name', all['general.name'])
    show.fact('Family', all['general.architecture'])
    show.fact('Numbers in it', size >= 1e9 ? `${(size / 1e9).toFixed(1)} billion` : size >= 1e6 ? `${(size / 1e6).toFixed(1)} million` : size)
    show.fact('Mostly stored as', [...kinds].sort((a, b) => b[1] - a[1])[0]?.[0])
    const context = about('context_length')
    show.fact('Keeps in mind', context && `${Number(context).toLocaleString('en')} tokens, roughly ${Math.round(context * 0.75).toLocaleString('en')} words`)
    show.fact('Layers', about('block_count'))
    show.fact('Licence', all['general.license'])
    show.fact('Made by', all['general.author'] || all['general.organization'])
    show.words('How it wants to be talked to (chat template)', all['tokenizer.chat_template'])
    show.table('Notes', ['Name', 'Value'], Object.entries(all).filter(([k]) => k !== 'tokenizer.chat_template').map(([k, v]) => [k, String(v).slice(0, 200)]))
    show.table('Tables of numbers', ['Name', 'Shape', 'Stored as'], tables)
  },

  samples: [
    {
      name: 'tiny-parrot.gguf',
      about: 'Made for this page. It has only 144 numbers and can’t say a word.',
      expect: ['Name: Tiny Parrot', 'Keeps in mind: 2,048 tokens', 'blk.0.attn_q.weight | 8 × 8 | F16'],
      data: `gz:
H4sIAAAAAAACA42Ra2wUVRSA77KUFop0G4piIjq2rAFKpws0sLtT5i62KUZCQlOoEgjL7OztzNB52JlbSmnHpYlBgkRjwGCMCZT0hygaTDdru7Odu2jCK7yS
YtSQIEmjCCJtjEajEGS3M8lSNPH8Oa/vnHvuOWvXbmryAgCmgUmZ5egKRwtIRTon05zOixJGPO7UUQkAoMjJyzKncLOnwCqn5KFSJ75RUrupDZyua7hsCipL
PFKNPF3spHg+ULOMDsyZOkEnFjW9sG2XyGFDUg0pjioKx6F5TcVoF47KSBWwOD2XKAGg/BEmJmt8e5TXOlWcAzwAgCcfAZASQ/G4pAoFbXKvz3MorLUjVdqN
dFoQFJnOu8ZMB3LX6HV0vcFOd81ag3W3JyJZ1twEr3MxlzcQ54ZjGofdMBaRxzE592KS4WZjkvAfwxm8pqP8cDMKhpuUPQQAkAUgkgVgTxaAow/tbBaAGw99
cAoA36mnHmvKixyOYqS8JnM4f7s1DtLjp9o0nVIoSaUUZBicgAzKb/b0UAqtazKiTDNM5b38jVRMmeasHj+F1Hiuzm+WF74VRUosTnchSRDxNGez4LEPTMpc
dwlyOx2gOYzVaMe/lLo6t8aIB/wvGdjxCvzijAi/6vOxl0fWEF9vJzlQ9o7dFFgE32sy4XLPKPtnYynZ+iBBvt06k1RS37D6+yZs7H4B+sSDtv/ZnWQwEiFS
99Ps2ZQEfbWtcF5ReeZm/6vk3qhAgm8W2yWrGuCcrzFcktzP3hpbTAbGe8mM65fs9UuegKG/EvCPjmL4ZfiaHfzBJLftheTIyGF2nbUTZggL/1Yq7UX9O8iy
8Y2k3/tu/ZWrm+EH19rgT3Pvr2490UgqF2PyYNNee+Ghanj0YC9Mps6zF2eXkd/GE2TbG0Xk/obv2ZtLX4cNnipY5fvQTrR0kV/Dq8m6aDV7dW87LP2kBV7q
+y6zxbuFHL6OyPqKn0cGFzTB5l0GrPq9j/0lUkMOLO8lzW+dttU7Pvj2jQScf8gLM7ExG9S3BI+n7ljM8P66z5iS8EcnX7ZS6X3PZMMvMtsDFenjlpB8KXSL
2bcyNgQyDUPnVt5lakKfJgete8MTgWbmRPjCsfNpxpp/kgoPMI11rcM/Wm2pjiCorwveTk1Yzw1frhtiJkKrPt9sHUt/7B8Nr2D6a6vTR6znk3xojPkH5v/Y
DuAEAAA=`,
    },
  ],
}
