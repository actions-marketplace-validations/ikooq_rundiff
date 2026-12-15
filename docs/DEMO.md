# RunDiff demonstration

This is a two-minute walkthrough using only the synthetic data bundled with the app. It works after the page loads, even without GitHub API access.

1. Choose **Five-run history**. Five earlier successes span **4:08–4:40**, with a **4:20 median** from 5 of 5 earlier successes; the candidate is **8:00**. **What stands out** says it took longer than all five. The candidate outcome is explicit. The dot chart shows all six measured durations and the 5/5 coverage beside the test job shows every baseline had matching known timing. Synthetic run IDs are plain labels. This is a prompt to investigate, not proof of a cause. Choose **Replay** beside any earlier run to open it next to the candidate, then **Back to history**.
2. Choose **Slower run**. The two-run comparison shows a baseline elapsed time of **4:08** and a candidate elapsed time of **8:00**. They start at zero on the same ruler; short jobs overlap the longer test job.
3. In **Run replay**, choose **Jump to baseline finish**. The baseline is finished while the candidate is still running **Run tests**. Move the slider earlier to see **Install dependencies**, or press **Play** to watch the line reach the candidate finish.
4. Open the test job below the timeline. **Install dependencies** grew from 42 seconds to 2:26 (+1:44), and **Run tests** grew from 2:10 to 4:21 (+2:11). The total elapsed change is **+3:52**. These are observations, not an explanation of why they happened.
5. Choose **Failed run**. **What failed first** names **Run tests** in the test job at 3:16, the package job is **Skipped**, and the shorter time is not called a speedup.
6. Copy the Markdown summary from either view as a PR/issue handoff, or export the standalone HTML report. In history mode you can also copy a link that preselects the mode and fills the public candidate URL; the recipient starts analysis explicitly. RunDiff does not post anything automatically.

For a live extension, paste one public GitHub Actions run URL into the default history form, or choose **Compare two runs** for a specific pair. Both paths use anonymous GitHub REST requests and can be limited by the shared IP's quota. The synthetic walkthrough is the dependable presentation path.
