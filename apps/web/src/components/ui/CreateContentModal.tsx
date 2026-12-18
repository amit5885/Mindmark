import { useRef, useState } from "react";
import { CrossIcon } from "../icons/CrossIcon";
import { Button } from "./Button";
import { Input } from "./Input";
import axios from "axios";
import { BACKEND_URL } from "../../config";

interface CreateContentModalProps {
  open: boolean;
  onClose: () => void;
}

enum ContentType {
  twitter = "twitter",
  youtube = "youtube",
}

// Controll component
export function CreateContentModal({ open, onClose }: CreateContentModalProps) {
  const titleRef = useRef<HTMLInputElement>(null);
  const linkRef = useRef<HTMLInputElement>(null);
  const [type, setType] = useState<ContentType>(ContentType.twitter);

  async function addContent() {
    const title = titleRef.current?.value;
    const link = linkRef.current?.value;

    try {
      await axios.post(
        `${BACKEND_URL}/api/v1/content`,
        {
          title,
          link,
          type,
        },
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        },
      );
    } catch (error) {
      console.error(error);
    } finally {
      onClose();
    }
  }

  return (
    <div>
      {open && (
        <div>
          <div className="w-screen h-screen bg-slate-500 fixed top-0 left-0 opacity-50 flex justify-center"></div>
          <div className="w-screen h-screen fixed top-0 left-0 flex justify-center">
            <div className="flex flex-col justify-center">
              <div className="bg-white opacity-100 p-4 rounded">
                <div className="flex justify-end">
                  <div onClick={onClose} className="cursor-pointer">
                    <CrossIcon />
                  </div>
                </div>
                <div>
                  <Input ref={titleRef} placeholder={"Title"} />
                  <Input ref={linkRef} placeholder={"Link"} />
                </div>
                <div>
                  <h1>Type</h1>
                  <div className="flex gap-2 justify-center pb-2 ">
                    <Button
                      text={"youtube"}
                      variant={type === "youtube" ? "primary" : "secondary"}
                      onClick={() => {
                        setType(ContentType.youtube);
                      }}
                    />
                    <Button
                      text={"twitter"}
                      variant={type === "twitter" ? "primary" : "secondary"}
                      onClick={() => {
                        setType(ContentType.twitter);
                      }}
                    />
                  </div>
                </div>
                <div className="flex justify-center">
                  <Button
                    variant={"primary"}
                    text={"Submit"}
                    onClick={addContent}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
