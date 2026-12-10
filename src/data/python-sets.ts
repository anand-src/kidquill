/**
 * Canonical Python set definitions, resolved from the supplied authoring plan
 * to stable question ids. They are not registered until the full course is
 * validated.
 */
export const pythonLessonSets: Record<string, string[]> = {
  'python-introduction': ['py-gs-hello-output', 'py-gs-print-function', 'py-gs-unterminated-string', 'py-gs-no-compile-step', 'py-gs-expression-output'],
  'python-syntax-indentation': ['py-syn-comment', 'py-syn-missing-indent', 'py-syn-case-sensitive', 'py-syn-if-output'],
  'python-input-output': ['py-io-01', 'py-io-02', 'py-io-03', 'py-io-04', 'py-io-05'],
  'python-variables': ['py-var-01', 'py-var-02', 'py-var-03', 'py-var-04', 'py-var-05'],
  'python-data-types': ['py-type-01', 'py-type-02', 'py-type-03', 'py-type-04', 'py-type-05'],
  'python-type-conversion': ['py-convert-01', 'py-convert-02', 'py-convert-03', 'py-convert-04', 'py-convert-05'],
  'python-operators': ['py-op-01', 'py-op-02', 'py-op-03', 'py-op-04', 'py-op-05'],
  'python-conditionals': ['py-if-01', 'py-if-02', 'py-if-03', 'py-if-04', 'py-if-05'],
  'python-while-loops': ['py-while-01', 'py-while-02', 'py-while-03', 'py-while-04', 'py-while-05'],
  'python-for-loops': ['py-for-01', 'py-for-02', 'py-for-03', 'py-for-04', 'py-for-05'],
  'python-loop-control': ['py-loop-01', 'py-loop-02', 'py-loop-03', 'py-loop-04', 'py-loop-05'],
  'python-strings': ['py-str-01', 'py-str-02', 'py-str-03', 'py-str-04', 'py-str-05'],
  'python-lists': ['py-list-01', 'py-list-02', 'py-list-03', 'py-list-04', 'py-list-05'],
  'python-tuples-sets': ['py-set-01', 'py-set-02', 'py-set-03', 'py-set-04', 'py-set-05'],
  'python-dictionaries': ['py-dict-01', 'py-dict-02', 'py-dict-03', 'py-dict-04', 'py-dict-05'],
  'python-functions': ['py-func-01', 'py-func-02', 'py-func-03', 'py-func-04', 'py-func-05', 'py-func-06'],
  'python-scope-arguments': ['py-scope-01', 'py-scope-02', 'py-scope-03', 'py-scope-04', 'py-scope-05'],
  'python-modules': ['py-module-01', 'py-module-02', 'py-module-03', 'py-module-04', 'py-module-05'],
  'python-exceptions-files': ['py-file-01', 'py-file-02', 'py-file-03', 'py-file-04', 'py-file-05'],
  'python-oop-basics': ['py-oop-01', 'py-oop-02', 'py-oop-03', 'py-oop-04', 'py-oop-05'],
}

export const pythonRevisionSets: Record<string, string[]> = {
  'revision-getting-started': ['py-io-01', 'py-io-02', 'py-io-03', 'py-io-04', 'py-io-05', 'py-gs-hello-output', 'py-gs-print-function', 'py-gs-unterminated-string', 'py-gs-no-compile-step', 'py-gs-expression-output'],
  'revision-variables-data': ['py-var-01', 'py-var-03', 'py-var-05', 'py-type-02', 'py-type-05', 'py-convert-01', 'py-convert-05', 'py-op-01', 'py-op-02', 'py-op-04'],
  'revision-control-flow': ['py-if-01', 'py-if-04', 'py-while-02', 'py-while-04', 'py-for-01', 'py-for-04', 'py-for-05', 'py-loop-02', 'py-loop-04', 'py-loop-05'],
  'revision-collections': ['py-str-01', 'py-str-04', 'py-list-02', 'py-list-05', 'py-set-01', 'py-set-04', 'py-set-05', 'py-dict-02', 'py-dict-04', 'py-dict-05'],
  'revision-functions': ['py-func-01', 'py-func-04', 'py-func-05', 'py-func-06', 'py-scope-02', 'py-scope-04', 'py-scope-05', 'py-module-01', 'py-module-02', 'py-module-05'],
  'revision-practical': ['py-file-01', 'py-file-02', 'py-file-03', 'py-file-04', 'py-file-05', 'py-oop-01', 'py-oop-02', 'py-oop-03', 'py-oop-04', 'py-oop-05'],
}

export const pythonFinalAssessment: string[] = [
  'py-io-01', 'py-io-04', 'py-var-03', 'py-var-05', 'py-type-03', 'py-convert-01', 'py-convert-05',
  'py-op-04', 'py-if-02', 'py-while-04', 'py-for-04', 'py-loop-04', 'py-str-04', 'py-list-05',
  'py-set-04', 'py-dict-04', 'py-func-04', 'py-scope-04', 'py-file-04', 'py-oop-05',
]
