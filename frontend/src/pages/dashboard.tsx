import { useState } from "react";
import { PlusIcon } from "../components/icons/PlusIcon.tsx";
import { Button } from "../components/ui/Button.tsx";
import { Card } from "../components/ui/Card.tsx";
import { ShareIcon } from "../components/icons/ShareIcon.tsx";
import { CreateContentModal } from "../components/ui/CreateContentModal.tsx";
import { Sidebar } from "../components/ui/Sidebar.tsx";
import { useContent } from "../hooks/useContent.tsx";
import axios from "axios";
import { BACKEND_URL } from "../config.ts";

export default function Dashboard() {
  const [modalOpen, setModalOpen] = useState(false);
  const { content, loading, error } = useContent();

  async function handleShare() {
    try {
      const response = await axios.post(
        `${BACKEND_URL}/api/v1/brain/share`,
        {
          share: true,
        },
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        },
      );

      const shareUrl = `${window.location.origin}/share/${response.data.message}`;
      navigator.clipboard.writeText(shareUrl);
      alert("Link copied to clipboard");
    } catch {
      console.error(error);
    }
  }

  if (loading) {
    return <div>Loading...</div>;
  }

  if (error) {
    return <div>{error}</div>;
  }

  return (
    <div>
      <Sidebar />
      <div className="p-4 ml-72 min-h-screen bg-gray-100">
        <CreateContentModal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
        />
        <div className="flex justify-end gap-2">
          <Button
            onClick={() => setModalOpen(true)}
            variant="primary"
            text="Add content"
            startIcon={<PlusIcon />}
          />
          <Button
            variant="secondary"
            text="Share"
            startIcon={<ShareIcon />}
            onClick={handleShare}
          />
        </div>
        <div className="flex flex-wrap gap-4">
          {/* {JSON.stringify(content)} */}

          {Array.isArray(content) && content.length > 0 ? (
            content.map(({ _id, title, link, type, index }) => (
              <Card
                key={index}
                id={_id}
                type={type}
                title={title}
                link={link}
              />
            ))
          ) : (
            <p>No content available.</p>
          )}
        </div>
      </div>
    </div>
  );
}
