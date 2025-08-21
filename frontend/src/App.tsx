import "./App.css";
import { Button } from "./components/ui/Button";
import { PlusIcon } from "./components/icons/PlusIcon";
import { ShareIcon } from "./components/icons/ShareIcon";

function App() {
  return (
    <>
      <Button
        variant="primary"
        size="sm"
        text="Hello"
        startIcon={<PlusIcon size="sm" />}
        endIcon={<ShareIcon size="sm" />}
      />

      <Button
        variant="primary"
        text="Share"
        startIcon={<PlusIcon />}
        endIcon={<ShareIcon />}
      />

      <Button
        variant="primary"
        size="lg"
        text="Share"
        startIcon={<PlusIcon size="lg" />}
        endIcon={<ShareIcon size="lg" />}
      />
    </>
  );
}

export default App;
