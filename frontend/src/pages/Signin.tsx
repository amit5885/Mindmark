import axios from "axios";
import { useRef } from "react";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { BACKEND_URL } from "../config";
import { useNavigate } from "react-router-dom";

export function Signin() {
  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  async function signinSubmit() {
    const username = usernameRef.current?.value;
    const password = passwordRef.current?.value;

    if (username && password) {
      try {
        const response = await axios.post(BACKEND_URL + "/api/v1/signin", {
          username,
          password,
        });

        if (response.status === 200) {
          const jwt = response.data.token;
          localStorage.setItem("token", jwt);

          navigate("/dashboard");
        } else {
          alert("Signin failed");
        }
      } catch (error) {
        alert("Error occurred during signin");
        console.error(error);
      }
    } else {
      alert("Please enter both username and password");
    }
  }
  return (
    <div className="h-screen w-screen  bg-gray-200 flex justify-center items-center">
      <div className="bg-white rounded  min-w-48 p-8">
        <Input ref={usernameRef} placeholder="Username" />
        <Input ref={passwordRef} placeholder="Password" />

        <div className="flex justify-center">
          <Button
            variant="primary"
            text="Signin"
            fullWidth={true}
            loading={false}
            onClick={signinSubmit}
          />
        </div>
      </div>
    </div>
  );
}
