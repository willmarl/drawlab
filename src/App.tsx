import { useHashExercise } from "@/app/useHashExercise"
import { getExercise } from "@/exercises/registry"
import { PracticeProvider } from "@/practice/PracticeProvider"

export function App() {
  const { exerciseId, setExerciseId } = useHashExercise()
  const exercise = getExercise(exerciseId)
  const Exercise = exercise.Component

  return (
    <PracticeProvider exerciseId={exerciseId} onNavigate={setExerciseId}>
      <Exercise
        key={exerciseId}
        activeId={exerciseId}
        onSelectExercise={setExerciseId}
      />
    </PracticeProvider>
  )
}

export default App
