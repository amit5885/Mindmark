import axios from "axios";
import { BACKEND_URL } from "../../config";
import { DeleteIcon } from "../icons/DeleteIcon";
import { ShareIcon } from "../icons/ShareIcon";
import { TwitterIcon } from "../icons/TwitterIcon";
import { YoutubeIcon } from "../icons/YoutubeIcon";

interface CardProps {
  id: string;
  title: string;
  link: string;
  type: "twitter" | "youtube";
}

export function Card({ id, title, link, type }: CardProps) {
  async function handleDelete(id: string) {
    try {
      await axios.delete(`${BACKEND_URL}/api/v1/content`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        data: {
          contentId: id,
        },
      });
    } catch (error) {
      console.error(error);
    }
  }

  return (
    <div>
      <div className="max-w-72 p-4 min-h-48 min-w-72 bg-white rounded-md border border-gray-200 overflow-hidden">
        <div className="flex justify-between">
          <div className="flex items-center text-md gap-2">
            {type === "twitter" ? <TwitterIcon /> : <YoutubeIcon />}
            {title}
          </div>
          <div className="flex items-center gap-2 text-gray-500">
            <a href={link} target="_blank">
              <ShareIcon />
            </a>
            <div
              role="button"
              onClick={() => handleDelete(id)}
              className="cursor-pointer"
            >
              <DeleteIcon />
            </div>
          </div>
        </div>

        <div className="pt-4">
          {type === "youtube" && (
            <iframe
              className="w-full h-full"
              src={link.replace("watch?v=", "embed/")}
              title="YouTube video player"
              frameBorder="0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            ></iframe>
          )}
          {type === "twitter" && (
            <blockquote className="twitter-tweet">
              <a href={link.replace("x.com", "twitter.com")}></a>
            </blockquote>
          )}
        </div>
      </div>
    </div>
  );
}
