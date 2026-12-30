import ConverterContextProvider from './context/ConverterContext'
import './App.css'
import Header from './components/Header'
import Form from './components/Form'
import ErrorBox from './components/ErrorBox'
import FieldList from './components/FieldList'
import Recipes from './components/Recipes'

const App = () => (
  <div className="main">
    <ConverterContextProvider>
      <Header />
      <Form />
      <ErrorBox />
      <FieldList />
      <Recipes />
    </ConverterContextProvider>
  </div>
)

export default App
