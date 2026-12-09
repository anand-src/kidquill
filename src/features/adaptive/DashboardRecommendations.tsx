import { Link } from 'react-router-dom'
import { languages } from '../../data/curriculum'
import { practiceLabels } from './modes'
import { useLearningModel, type LearningProps } from './use-learning-model'

export default function DashboardRecommendations(props: LearningProps) {
  const { model } = useLearningModel(props)
  if (!model) return null
  const { mode, reason, weak, due } = model.recommendation
  return <section className="card reading-card adaptive-summary" aria-labelledby="dashboard-practice">
    <div><h2 id="dashboard-practice">Recommended practice</h2><p>{reason}</p>
      <Link className="text-link" to={`/adaptive?mode=${mode}`}>{practiceLabels[mode]}</Link></div>
    <div><h2>Smart revision</h2><p>{due ? `${due} ready to revisit` : 'Nothing due today'}</p>
      <Link className="text-link" to="/adaptive?mode=revision">Open revision</Link></div>
    {weak.length > 0 && <div><h2>Topics to revisit</h2><p>{weak.slice(0, 2).map(item => languages[0].topics.find(topic => topic.id === item.id)?.title).join(' · ')}</p>
      <Link className="text-link" to="/progress">See topic evidence</Link></div>}
  </section>
}
