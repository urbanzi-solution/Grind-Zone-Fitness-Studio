export default function DetailedTransactions() {
  const members = [
    {
      name: "Ananya",
      id: "SJ377",
      avatar: "https://lh3.googleusercontent.com/aida-public/AB6AXuC5ZpZN800sLSFwG5Clz1YDOIwPy-yfMJ4ql8Ir9MtczkAjhGVRxMRxZsAFILYEn2rafwVKQtQWERnYOpjNtBNU2u2XQQxzbtY194osTsSY7wkgNkdpRhNcRxNJP3YWPYEGAdPBzKSgIqOYDeZnRQ4Al4PxTRfDC_O7ayShIHXjV83f-e8PDZNAI9C6lLglkdqhnS0pL5OFmGKyas7ZtGfcc8N-2zuAPBfPcWnhuuGlkwEYwaSu8oBAGnvunS5qIxYVLky5xYPfKSwC",
      status: "Active",
      joinDate: "JD: Oct 24, 2024",
      membership: "Gold Membership",
      paymentStatus: "Fully Paid",
      amountPaid: "Rs 12,000",
      discount: "Rs 1,000",
      balance: "Rs 0",
      transactionType: "UPI",
      dues: "No Pending Dues"
    },
    {
      name: "Akhil Krishnan",
      id: "SJ374",
      avatar: "https://lh3.googleusercontent.com/aida-public/AB6AXuByxXTF1R0z7ZkpPq8rYNv2opMEG-MN0GPy-e3JToI81Ch6Qv_TzswZvet2dPtWNm1Ocf60QiKig-WG9Ad-q6eN-s-DGV51HE9tVrJzmi5yLxXcKJxmxymEpo0uREZ-YbBevNCc3kBtnDwEi9_XbSsKO6rcPGvwkFteqh9gKg_BvzJ1bTeyMiTfyyx9CLtIOPrnIrc6_wJ2POD8HXZXlDZOTnD60zOpRnAZ0Im5nO5L_3m0v-CEQsqNN_5fbGh1eyo5oVBSap7NhEb0",
      status: "Active",
      joinDate: "JD: Oct 23, 2024",
      membership: "Silver Membership",
      paymentStatus: "Fully Paid",
      amountPaid: "Rs 9,000",
      discount: "Rs 500",
      balance: "Rs 0",
      transactionType: "Card",
      dues: "No Pending Dues"
    },
    {
      name: "Kumar",
      id: "SJ376",
      avatar: "https://lh3.googleusercontent.com/aida-public/AB6AXuBqKAvdlZiSBUhp3MaP0tS9T8KtRc5D0j83HbAqSvfc4yK8sAgX6YReAeCaOpfIQBor9hDFZa4VR4oabsNS9tJC9ZluOr26orDDy_sT_OjiDuePL4D3QLjVODfTl5xSZx7w0ezkcfZ9sZpYPrkf6D0OC6DZoYn7S5ItZGEKTvSab27dbqQtMrR5MFkcDnoipaqVv8jnXmDWi2pXY5Jb6ga5AbIxM0E4tKLIvBCRifVYMq6psNLFS0VhowOjoabnf_IqGpbOVP-iOS4P",
      status: "Active",
      joinDate: "JD: Oct 22, 2024",
      membership: "Basic Membership",
      paymentStatus: "Partially Paid",
      amountPaid: "Rs 4,500",
      discount: "Rs 0",
      balance: "Rs 1,200",
      transactionType: "Cash",
      dues: "Pending Rs 1,200"
    }
  ];

  return (
    <section className="mt-5">
      <h3 className="text-[13px] font-medium text-white/40 mb-4 px-1">
        Detailed Transactions
      </h3>

      <div className="space-y-5">
        {members.map((member, i) => (
          <div key={i} className="glass rounded-3xl p-5">
            {/* Top Section - Avatar, Name, Status */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <img 
                  src={member.avatar} 
                  alt={member.name}
                  className="w-11 h-11 rounded-full object-cover border border-white/20"
                />
                <div>
                  <h4 className="text-[15px] font-semibold text-white">
                    {member.name}
                  </h4>
                  <p className="text-[10px] text-white/40 font-medium tracking-wide">
                    {member.id}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="bg-green-500/10 text-green-500 text-[10px] px-3 py-1 rounded-full font-bold">
                  {member.status}
                </span>
                <p className="text-[9px] text-white/30 mt-1.5 font-medium">
                  {member.joinDate}
                </p>
              </div>
            </div>

            {/* Payment Summary */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px] font-semibold text-white/70 mb-4">
              <div className="bg-white/5 border border-white/10 rounded-2xl px-3 py-2 flex justify-between items-center">
                <span className="text-white/50">Paid</span>
                <span className="text-white">{member.amountPaid}</span>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-2xl px-3 py-2 flex justify-between items-center">
                <span className="text-white/50">Discount</span>
                <span className="text-white">{member.discount}</span>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-2xl px-3 py-2 flex justify-between items-center">
                <span className="text-white/50">Balance</span>
                <span className={member.balance !== "Rs 0" ? "text-orange-300" : "text-green-300"}>
                  {member.balance}
                </span>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-2xl px-3 py-2 flex justify-between items-center">
                <span className="text-white/50">Type</span>
                <span className="text-white">{member.transactionType}</span>
              </div>
            </div>

            {/* Divider */}
            <div className="h-px bg-white/5 w-full mb-4"></div>

            {/* Bottom Section - Membership Details */}
            <div className="flex items-center justify-between text-[11px] font-medium">
              <span className="text-white/50">
                {member.membership}
              </span>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 bg-green-500 rounded-full shadow-[0_0_8px_rgba(34,197,94,0.6)]"></span>
                <span className="text-white/70">
                  {member.paymentStatus}
                </span>
              </div>
              <span className={member.dues.includes("Pending") ? "text-orange-300" : "text-white/30"}>
                {member.dues}
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}